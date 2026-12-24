import { Frames, Scene } from './StoryFrames'
import React, { useEffect, useMemo, useState, useRef } from 'react'
import { ExperimentHeader } from './AttentionExperiment'
import LearningCycle from './LearningCycle'

const TOTAL = 12

const STORY_STEPS = [
  {
    step: 1,
    kicker: '01 · 可靠传输与流水线',
    title: '滑动窗口：发送方无需每包停等确认',
    summary: '如果每发一个包都停下来等待对方确认（停等协议），信道大部分时间都在空闲等待传播时延。滑动窗口允许在收到确认前连续发送多个报文（在途报文），大幅提高信道利用率。',
    why: '停等协议的信道吞吐量受往返时延 RTT 严重制约，滑动窗口流水线机制是现代高速网络传输的基石。',
    visual: 'window_structure'
  },
  {
    step: 2,
    kicker: '02 · 窗口前移推进',
    title: '累计确认机制与窗口向右滑动',
    summary: 'TCP 采用累计确认（Cumulative ACK），ACK=n 表示序号 n 之前的所有数据均已无误收到。收到 ACK 后，发送窗口左边界向右推进，右侧释放出新的发送配额。',
    why: '累计确认不仅简化了状态维护，而且当某些中间的 ACK 报文在网络丢失时，后续更大的 ACK 能直接一并确认。',
    visual: 'window_slide'
  },
  {
    step: 3,
    kicker: '03 · 端到端保护',
    title: '流量控制：由接收方缓存 rwnd 约束',
    summary: '接收方的应用进程读取速度有限。接收方通过 TCP 首部中的“窗口字段（rwnd）”实时告知发送方自己当前剩余的接收缓存空间。发送方的发送窗口绝不能超过 rwnd，防止接收端缓冲区溢出。',
    why: '流量控制解决的是通信两端“发送端太快、接收端处理太慢”的局部匹配问题。',
    visual: 'flow_control'
  },
  {
    step: 4,
    kicker: '04 · 全局网络保护',
    title: '拥塞控制：有效窗口的双限瓶颈法则',
    summary: '整个互联网如同一个公用交通网络，若所有主机盲目向网络倾倒数据，路由器缓冲区溢出引发全网雪崩（拥塞崩溃）。发送方维护拥塞窗口 cwnd，有效发送窗口必须取两者的较小值：min(rwnd, cwnd)。',
    why: '流量控制是点对点的端系统保护；拥塞控制是全网性的全局容量自适应。',
    visual: 'dual_limit'
  },
  {
    step: 5,
    kicker: '05 · 带宽快速探测',
    title: '慢启动算法：指数爆炸式倍增',
    summary: '刚建立连接时，发送方对网络容量一无所知。慢启动让 cwnd 从 1 起步，每经过一个往返时间（RTT），收到一轮确认就使 cwnd 翻倍：1 ➔ 2 ➔ 4 ➔ 8，以指数级速度快速探顶网络吞吐上限。',
    why: '“慢启动”一点也不慢，其增长速率呈指数爆炸，能以最短时间利用高带宽链路。',
    visual: 'slow_start'
  },
  {
    step: 6,
    kicker: '06 · 平稳逼近容量',
    title: '拥塞避免算法：到达阈值转为线性增长',
    summary: '当 cwnd 达到慢启动门限（ssthresh）后，若继续翻倍极易撑爆路由器。此时切换为拥塞避免算法，每个 RTT 只增加 1 个报文段（线性加法增大），小心翼翼地逼近网络极限。',
    why: '加法增大使得发送速率在接近信道极限时更加平稳可控，避免引发大面积剧烈丢包。',
    visual: 'congestion_avoidance'
  },
  {
    step: 7,
    kicker: '07 · 拥塞信号与回退',
    title: '丢包信号与乘法减小：动态自适应平衡',
    summary: '当网络出现丢包超时时，发送方判定网络发生严重拥塞。立即启动“乘法减小”：将 ssthresh 砍半，cwnd 直接断崖回退到 1，重新进入慢启动，给网络路由器让出充足的排空恢复时间。',
    why: '加法增大、乘法减小（AIMD）在数学上被证明具有收敛性与公平性，是互联网稳定运行的核心保障。',
    visual: 'loss_recovery'
  }
]

// 动画导学右侧高动态可视化组件 (大字号、鲜艳高对比度、高质感动画)
function WindowStoryVisual({ stageIndex }) {
  const limits = [[1,2,3,4],[4,4,4,4],[6,4,2,5],[3,5,6,6],[1,2,4,8],[8,9,10,11],[8,1,2,4]][stageIndex]
  return <Frames key={stageIndex} count={4}>{i => {
    const size = limits[i], base = stageIndex===1 ? i : 0
    const notes = ['依次发出报文段，不必每发一段就停下来等待。','以每段一个序号为例。白色为已确认，橙色为窗口右界。','接收端通告的可用空间发生变化，发送上限随之改变。','接收窗口固定为 6，拥塞窗口依次为 3、5、7、9。','理想条件下，每轮收到全部确认，窗口翻倍。','达到门限后，每轮增加一个报文段。','假设在途 8 段时发生超时，门限降至 4，窗口从 1 重新增长。']
    const titles = ['已发送','ACK ' + (base+1),'rwnd','min(6, '+[3,5,7,9][i]+')','慢启动','拥塞避免','超时恢复']
    return <Scene title={titles[stageIndex]} value={size + ' 个报文段'} note={notes[stageIndex]}>
      <div className="window-bars">{Array.from({length:12},(_,k)=><b key={k} className={k<base?'filled':k<base+size?'lit':''}>{k+1}</b>)}</div>
      <div className="capacity-track"><i style={{width:size/12*100+'%',marginLeft:base/12*100+'%'}} /></div>
    </Scene>
  }}</Frames>
}

function WindowStory() {
  const [step, setStep] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        setStep(prev => {
          if (prev >= STORY_STEPS.length - 1) {
            setIsPlaying(false)
            return prev
          }
          return prev + 1
        })
      }, 5900)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [isPlaying])

  const cur = STORY_STEPS[step]

  return (
    <section className="transformer-story window-story" style={{ marginBottom: '24px' }}>
      <header className="story-intro">
        <div>
          <span className="story-kicker">动画导学 · 约 3 分钟</span>
          <h2>窗口越大不一定越快，还要看网络能否承受</h2>
          <p>滑动窗口提高并行度，流量控制保护接收端，拥塞控制保护整个网络。</p>
        </div>
        <div className="memory-story-badge" style={{ padding: '16px 20px', minWidth: '130px' }}>
          <strong>有效窗口</strong>
          <span>min(rwnd, cwnd)</span>
          <small>接收能力 ∩ 网络能力</small>
        </div>
      </header>

      {/* 步骤时间轴导航 */}
      <nav className="story-timeline" style={{ '--story-steps': STORY_STEPS.length }}>
        {STORY_STEPS.map((s, idx) => (
          <button
            key={idx}
            className={`${step === idx ? 'active' : ''} ${idx < step ? 'passed' : ''}`}
            onClick={() => { setStep(idx); setIsPlaying(false) }}
          >
            <i>{idx < step ? '✓' : idx + 1}</i>
            <span>{s.title.split('：')[0].split('(')[0].trim()}</span>
          </button>
        ))}
      </nav>

      {/* 导学主体布局：左侧文字说明(35%)，右侧大画幅动画(65%) */}
      <div className="story-stage" key={step}>
        <div className="story-copy" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <span style={{ fontSize: '0.85rem', color: '#2f8fe3', fontWeight: 'bold' }}>{cur.kicker}</span>
            <h3 style={{ fontSize: '1.25rem', margin: '8px 0', color: '#fff' }}>{cur.title}</h3>
            <p style={{ fontSize: '0.98rem', lineHeight: '1.7', color: '#cbd5e1' }}>{cur.summary}</p>
          </div>
          <aside style={{ background: 'rgba(47, 143, 227, 0.12)', borderLeft: '4px solid #2f8fe3', padding: '12px 14px', borderRadius: '4px' }}>
            <strong style={{ color: '#2f8fe3', fontSize: '0.92rem' }}>为什么重要？</strong>
            <p style={{ fontSize: '0.88rem', color: '#e2e8f0', margin: '4px 0 0' }}>{cur.why}</p>
          </aside>
        </div>

        {/* 右侧动态可视化 */}
        <div className="story-visual">
          <WindowStoryVisual stageIndex={step} />
        </div>
      </div>

      <footer className="story-controls">
        <button
          disabled={step === 0}
          onClick={() => { setStep(s => Math.max(0, s - 1)); setIsPlaying(false) }}
        >
          ← 上一步
        </button>
        <button
          className={`story-play ${isPlaying ? 'playing' : ''}`}
          onClick={() => setIsPlaying(!isPlaying)}
        >
          {isPlaying ? '暂停' : '▶ 自动播放导学'}
        </button>
        <button
          disabled={step === STORY_STEPS.length - 1}
          onClick={() => { setStep(s => Math.min(STORY_STEPS.length - 1, s + 1)); setIsPlaying(false) }}
        >
          下一步 →
        </button>
      </footer>
    </section>
  )
}

function PacketTrack({ step, rwnd }) {
  const win = Math.min(rwnd, step.cwnd)
  return (
    <div className="packet-track" style={{ display: 'grid', gridTemplateColumns: `repeat(${TOTAL}, 1fr)`, gap: '8px', margin: '24px 0' }}>
      {Array.from({ length: TOTAL }, (_, i) => i + 1).map((p) => {
        const isAcked = step.acked.includes(p)
        const isLost = step.lost === p
        const isFlight = step.inFlight.includes(p)
        const inWindow = p >= step.base && p < step.base + win

        const cls = isAcked ? 'acked' : isLost ? 'lost' : isFlight ? 'flight' : inWindow ? 'window' : ''
        
        return (
          <div
            className={cls}
            key={p}
            style={{
              height: '90px',
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              border: inWindow ? '2.5px solid #2f8fe3' : '1px solid #e2e8f0',
              background: isAcked ? '#10b981' : isLost ? '#ef4444' : isFlight ? '#3b82f6' : inWindow ? '#eff6ff' : '#f8fafc',
              color: isAcked || isLost || isFlight ? '#fff' : '#1e293b',
              transition: 'all 0.3s'
            }}
          >
            <span style={{ fontSize: '1.35rem', fontWeight: '900' }}>{p}</span>
            <i style={{ fontStyle: 'normal', fontSize: '0.8rem', marginTop: '4px', fontWeight: 'bold' }}>
              {isAcked ? '已确认' : isLost ? '丢弃' : isFlight ? '发送中' : inWindow ? '可用' : '等待'}
            </i>
          </div>
        )
      })}
    </div>
  )
}

function CwndChart({ steps, index }) {
  const shown = steps.slice(0, index + 1)
  const max = Math.max(8, ...shown.map(s => s.cwnd))
  const points = shown.map((s, i) => `${20 + i * (560 / Math.max(1, steps.length - 1))},${105 - (s.cwnd / max) * 85}`).join(' ')
  
  return (
    <div className="cwnd-chart" style={{ marginTop: '16px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <strong style={{ fontSize: '1rem', color: '#1e293b' }}>拥塞窗口变化动态轨迹 (cwnd)</strong>
        <span style={{ fontSize: '0.85rem', color: '#64748b' }}>慢启动 (指数) ➔ 拥塞避免 (线性) ➔ 超时丢包回退</span>
      </div>
      <svg viewBox="0 0 600 120" style={{ width: '100%', height: '110px' }} preserveAspectRatio="none">
        <line x1="20" y1="105" x2="580" y2="105" stroke="#cbd5e1" strokeWidth="1.5" />
        <polyline points={points} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  )
}

function simulate(rwnd, lossAt) {
  let base = 1, cwnd = 1, ssthresh = 8, lostOnce = false, acked = []
  const steps = [snap('准备发送', '连接刚建立，cwnd 从 1 个报文起步 (慢启动初期)。', [], null, '慢启动')]
  let guard = 0

  while (base <= TOTAL && guard++ < 30) {
    const count = Math.max(1, Math.floor(Math.min(rwnd, cwnd)))
    const batch = Array.from({ length: Math.min(count, TOTAL - base + 1) }, (_, i) => base + i)
    steps.push(snap('发送数据', `当前有效窗口允许本轮发送报文 [${batch.join(', ')}]。`, batch, null, cwnd < ssthresh ? '慢启动' : '拥塞避免'))

    if (lossAt && batch.includes(lossAt) && !lostOnce) {
      lostOnce = true
      steps.push(snap('检测到网络丢包', `报文 Packet ${lossAt} 未到达对端，发送方 RTO 定时器等待超时。`, batch, lossAt, '拥塞告警'))
      ssthresh = Math.max(2, Math.floor(cwnd / 2))
      cwnd = 1
      steps.push(snap('超时重传与回退', `cwnd 强制回退到 1，门限 ssthresh 调整为 ${ssthresh}，重新启动发送。`, [], lossAt, '慢启动'))
      continue
    }

    acked = [...acked, ...batch.filter(p => !acked.includes(p))].sort((a, b) => a - b)
    base = batch.at(-1) + 1
    cwnd = cwnd < ssthresh ? Math.min(16, cwnd * 2) : Math.min(16, cwnd + 1)
    steps.push(snap('收到累计确认', `接收方成功累计确认至 Packet ${base - 1}，发送窗口向右平移。`, [], null, cwnd < ssthresh ? '慢启动' : '拥塞避免'))
  }

  steps.push({ ...snap('传输全部完成', '所有报文均已成功收到 ACK 确认，窗口停止滑动。', [], null, '完成'), done: true })
  return steps

  function snap(event, message, inFlight, lost, phase) {
    return {
      event,
      message,
      inFlight: [...inFlight],
      lost,
      phase,
      base,
      cwnd,
      ssthresh,
      acked: [...acked],
      done: false
    }
  }
}

export default function SlidingWindowExperiment({ experiment }) {
  const [rwnd, setRwnd] = useState(5)
  const [loss, setLoss] = useState(7)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)

  const steps = useMemo(() => simulate(rwnd, loss), [rwnd, loss])
  const step = steps[Math.min(index, steps.length - 1)]

  useEffect(() => {
    setIndex(0)
    setPlaying(false)
  }, [rwnd, loss])

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      setIndex(v => {
        if (v >= steps.length - 1) {
          setPlaying(false)
          return v
        }
        return v + 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [playing, steps.length])

  return (
    <>
      <ExperimentHeader experiment={experiment} eyebrow="计算机网络实验 02 · 传输层" />

      {/* 动画导学区 */}
      <WindowStory />

      {/* 自由探索交互实验室 */}
      <div className="explore-heading">
        <span>自由探索 · 发送窗口同时受两种限制</span>
        <h2>滑动窗口与拥塞控制 (TCP Congestion Control) 实验室</h2>
        <p>调整接收端窗口 rwnd 与注入丢包节点，逐轮观测慢启动、拥塞避免、超时重传与 cwnd 动态曲线。</p>
      </div>

      <div className="lab-layout window-layout" style={{ gridTemplateColumns: '320px 1fr' }}>
        {/* 左侧控制台 */}
        <aside className="control-panel">
          <div className="panel-title">
            <span>传输与信道参数</span>
            <i>{step.phase}</i>
          </div>

          <label className="range-field" style={{ marginTop: '12px' }}>
            <span>
              <b style={{ fontSize: '0.95rem' }}>接收窗口 rwnd</b>
              <i style={{ fontSize: '1.1rem', color: '#2563eb' }}>{rwnd}</i>
            </span>
            <small style={{ fontSize: '0.8rem', color: '#64748b' }}>接收方当前剩余缓存配额</small>
            <input type="range" min="2" max="8" value={rwnd} onChange={e => setRwnd(Number(e.target.value))} />
          </label>

          <label className="field-block" style={{ marginTop: '14px' }}>
            <span>首次模拟丢包的报文</span>
            <small style={{ fontSize: '0.8rem', color: '#64748b' }}>选“无丢包”可观察完整的慢启动与线性增长</small>
            <select
              value={loss}
              onChange={e => setLoss(Number(e.target.value))}
              style={{ padding: '8px', fontSize: '0.92rem', borderRadius: '6px', fontWeight: 'bold' }}
            >
              <option value="0">无丢包 (理想顺畅网络)</option>
              {Array.from({ length: 9 }, (_, i) => i + 4).map(x => (
                <option key={x} value={x}>Packet {x} (报文丢失)</option>
              ))}
            </select>
          </label>

          <div className="step-counter" style={{ marginTop: '14px' }}>
            <span>当前传输步数</span>
            <strong>{index} / {steps.length - 1}</strong>
          </div>

          <input
            className="step-slider"
            type="range"
            min="0"
            max={steps.length - 1}
            value={index}
            onChange={e => {
              setIndex(Number(e.target.value))
              setPlaying(false)
            }}
          />

          <div className="step-buttons">
            <button disabled={!index} onClick={() => setIndex(index - 1)}>
              ← 上一步
            </button>
            <button disabled={index === steps.length - 1} onClick={() => setIndex(index + 1)}>
              下一步 →
            </button>
          </div>

          <button
            className="tree-play"
            onClick={() => {
              if (step.done) setIndex(0)
              setPlaying(v => !v)
            }}
          >
            {playing ? '暂停' : step.done ? '重新播放' : '▶ 自动步进传输'}
          </button>

          <div className="live-explanation" style={{ marginTop: '14px', background: '#f8fafc', borderLeft: '4px solid #2563eb', padding: '12px 14px', borderRadius: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: '#2563eb', fontWeight: 'bold' }}>{step.event}</span>
            <strong style={{ display: 'block', fontSize: '1.05rem', margin: '4px 0', color: '#1e293b' }}>{step.message}</strong>
            <div style={{ marginTop: '8px', padding: '8px 10px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.85rem', color: '#334155' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span style={{ color: '#64748b', fontSize: '0.82rem' }}>有效发送窗口计算</span>
                <span style={{ fontWeight: 700, color: '#1d4ed8', background: '#dbeafe', padding: '1px 8px', borderRadius: '4px', fontFamily: 'Consolas, monospace', fontSize: '0.88rem' }}>
                  {Math.min(rwnd, step.cwnd)}
                </span>
              </div>
              <div style={{ fontFamily: 'Consolas, monospace', fontSize: '0.82rem', color: '#475569', background: '#f1f5f9', padding: '4px 8px', borderRadius: '4px' }}>
                min(rwnd: {rwnd}, cwnd: {step.cwnd}) = {Math.min(rwnd, step.cwnd)}
              </div>
            </div>
          </div>
        </aside>

        {/* 右侧展示面板 */}
        <section className="visual-panel window-visual">
          <div className="visual-toolbar">
            <div>
              <strong style={{ fontSize: '1.1rem' }}>报文序列流动与窗口覆盖图</strong>
              <span style={{ fontSize: '0.85rem' }}>绿色：已确认 · 蓝色：在途中 · 红色：丢失 · 蓝框：当前授权发送窗口</span>
            </div>
            <span className="source-chip" style={{ fontSize: '0.9rem' }}>ACK {step.base}</span>
          </div>

          {/* 报文槽位长条 (字大、颜色鲜明) */}
          <PacketTrack step={step} rwnd={rwnd} />

          <div className="window-flow" style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '16px', alignItems: 'center' }}>
            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>发送方当前状态</span>
              <strong style={{ fontSize: '1.15rem', color: '#1e293b', marginTop: '4px' }}>窗口左边界 Base = {step.base}</strong>
            </div>

            <b style={{ color: '#2563eb', fontSize: '1.2rem', textAlign: 'center' }}>
              {step.event.includes('ACK') ? '⬅ 收到累计 ACK' : '数据流水线 ➔'}
            </b>

            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>接收端通告能力</span>
              <strong style={{ fontSize: '1.15rem', color: '#10b981', marginTop: '4px' }}>rwnd = {rwnd}</strong>
            </div>
          </div>

          <div className="window-metrics" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginTop: '16px' }}>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>拥塞窗口 cwnd</span>
              <strong style={{ fontSize: '1.3rem', color: '#2563eb', marginTop: '4px' }}>{step.cwnd}</strong>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>慢启动阈值 ssthresh</span>
              <strong style={{ fontSize: '1.3rem', color: '#f59e0b', marginTop: '4px' }}>{step.ssthresh}</strong>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>有效发送窗口</span>
              <strong style={{ fontSize: '1.3rem', color: '#10b981', marginTop: '4px' }}>{Math.min(rwnd, step.cwnd)}</strong>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
              <span style={{ fontSize: '0.82rem', color: '#64748b' }}>累计已确认进度</span>
              <strong style={{ fontSize: '1.3rem', color: '#1e293b', marginTop: '4px' }}>{step.acked.length} / {TOTAL}</strong>
            </div>
          </div>

          {/* 拥塞窗口曲线图 */}
          <CwndChart steps={steps} index={index} />
        </section>
      </div>

      <LearningCycle
        experimentId="sliding-window"
        prediction={{
          question: 'TCP 的有效发送窗口大小通常由什么决定？',
          options: ['只由接收方通告的 rwnd 决定', '只由网络拥塞窗口 cwnd 决定', '取接收窗口 rwnd 与拥塞窗口 cwnd 的较小值 min(rwnd, cwnd)'],
          answer: '取接收窗口 rwnd 与拥塞窗口 cwnd 的较小值 min(rwnd, cwnd)',
          explanation: '流量控制保护接收端缓存不溢出，拥塞控制保护整个网络不崩溃，发送方必须同时满足两者的限制。'
        }}
        operation={{
          title: '观察丢包对 cwnd 的惩罚回退',
          instruction: '先选择“无丢包”观察 cwnd 如何从慢启动平滑切换到拥塞避免；再设置“Packet 7 丢失”，观察超时后 cwnd 如何直接断崖回退至 1。'
        }}
        observation={`当前阶段为 ${step.phase}，cwnd=${step.cwnd}，ssthresh=${step.ssthresh}，有效发送窗口为 ${Math.min(rwnd, step.cwnd)}。`}
        summaryPrompt="为什么发生丢包后，TCP 要将 ssthresh 减半并把 cwnd 重置为 1？"
      />
    </>
  )
}
