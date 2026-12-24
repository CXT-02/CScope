import { Frames, Scene, Cells } from './StoryFrames'
import React, { useMemo, useState, useEffect, useRef } from 'react'
import { ExperimentHeader } from './AttentionExperiment'
import LearningCycle from './LearningCycle'

const STORY_STEPS = [
  {
    step: 1,
    kicker: '01 · 基础结构',
    title: 'IPv4 地址由 32 个连续二进制位组成',
    summary: '点分十进制（如 192.168.10.37）只是为了便于人类记忆的表示形式。在底层网卡与路由器中，IP 地址始终是 32 个无符号的 0 和 1 二进制序列（分为 4 个字节，每个字节 8 位）。',
    why: '理解 32 位二进制本质是掌握子网掩码、路由聚合和 CIDR 无类域间路由的关键。',
    visual: 'binary_split'
  },
  {
    step: 2,
    kicker: '02 · 划分边界',
    title: 'CIDR 斜杠切刀：网络位与主机位',
    summary: '无类别域间路由（CIDR）使用一条斜杠（如 /24）切开 32 位。斜杠前是网络前缀（Network ID），用于在全球或局域网中寻址该子网；斜杠后是主机号（Host ID），用于区分该子网内的具体设备。',
    why: '同一物理局域网中的所有设备必须共享完全相同的网络前缀才能实现直接二层互通。',
    visual: 'cidr_cut'
  },
  {
    step: 3,
    kicker: '03 · 提取利器',
    title: '子网掩码与按位与 (AND) 提取运算',
    summary: '子网掩码的网络位全为 1，主机位全为 0（如 /24 对应 255.255.255.0）。路由器将目标 IP 地址与子网掩码进行按位逻辑与（Bitwise AND）运算，瞬间将主机位全部抹零，得到该子网的网络地址！',
    why: '按位与运算可在硬件门电路中单时钟周期极速完成，这是路由器硬件线速查表的基础。',
    visual: 'bitwise_and'
  },
  {
    step: 4,
    kicker: '04 · 子网基准',
    title: '网络地址：主机位全 0 的子网代表',
    summary: '将 32 位地址中的主机位全部置为 0，得到该子网的“网络地址”（如 192.168.10.0）。网络地址代表整个网络本身，绝对不能分配给任何单个主机作为网卡 IP。',
    why: '路由表条目中的目标网段就是网络地址，用于指引数据包跨路由器转发。',
    visual: 'net_addr'
  },
  {
    step: 5,
    kicker: '05 · 全体广播',
    title: '广播地址：主机位全 1 的全员通知',
    summary: '将 32 位地址中的主机位全部翻转为 1，得到该子网的“受限广播地址”（如 192.168.10.255）。凡是发送给广播地址的数据报，网卡与交换机会复制并推送给子网内的所有主机。',
    why: 'ARP 寻址、DHCP 动态地址申请等关键网络协议均依赖广播地址实现初始握手。',
    visual: 'broadcast_addr'
  },
  {
    step: 6,
    kicker: '06 · 容量推导',
    title: '可用主机地址范围与 2^h - 2 容量法则',
    summary: '若主机位共有 h 位，则总共有 2^h 个二进制组合。传统 IPv4 子网必须扣除全 0 的网络地址和全 1 的广播地址，因此实际可分配给主机的有效地址数为 2^h - 2（/24 子网为 254 台）。',
    why: '地址范围从 网络地址+1（如 .1）一直到 广播地址-1（如 .254），通常将 .1 或 .254 分配给默认网关。',
    visual: 'host_capacity'
  }
]

function IpStoryVisual({ stageIndex }) {
  const octets = [192, 168, 10, 37]
  const result=subnet(octets,24)
  const lastOf=address=>Number(address.split('.').at(-1))
  const variants = [37,37,lastOf(result.network),lastOf(result.network),lastOf(result.broadcast),lastOf(result.first)]
  return <Frames key={stageIndex} count={stageIndex === 0 ? 4 : stageIndex === 5 ? 2 : 8} delay={800}>{i => {
    const last = stageIndex === 5 && i ? lastOf(result.last) : variants[stageIndex]
    const bits = (stageIndex ? last : octets[i]).toString(2).padStart(8,'0')
    const captions = ['第 ' + (i+1) + ' 个字节','网络 24 位 · 主机 8 位','37 AND 0 = 0','网络地址','广播地址','可用主机 · '+result.usable+' 个']
    return <Scene title={captions[stageIndex]} value={stageIndex ? '192.168.10.' + last : octets[i] + ' → ' + bits}
      note={['每个十进制分量都占 8 位。','前三个字节固定，观察最后 8 位主机号。','上方为 37 的二进制位，掩码末字节全为 0。','主机位清零，得到子网起点。','主机位全部置 1，得到广播地址。','首个可用地址与末个可用地址交替显示。'][stageIndex]}>
      <Cells items={[192,168,10,last]} active={stageIndex ? 3 : i} />
      {stageIndex===2 && <Cells items={[...'00100101']} active={i} />}
      <Cells items={[...bits]} active={stageIndex > 0 && stageIndex < 5 ? i : -1} done={8}/>
    </Scene>
  }}</Frames>
}

function IpStory() {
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
      }, 7300)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [isPlaying])

  const cur = STORY_STEPS[step]

  return (
    <section className="transformer-story ip-story" style={{ marginBottom: '24px' }}>
      <header className="story-intro">
        <div>
          <span className="story-kicker">动画导学 · 约 3 分钟</span>
          <h2>一条斜杠，切开网络身份与主机身份</h2>
          <p>从 32 个二进制位出发，推导掩码、网络地址、广播地址和主机范围。</p>
        </div>
        <div className="memory-story-badge" style={{ padding: '16px 20px', minWidth: '130px' }}>
          <strong>192.168.10.37</strong>
          <span>/24 前缀</span>
          <small>网络 24 位 · 主机 8 位</small>
        </div>
      </header>

      <nav className="story-timeline" style={{ '--story-steps': STORY_STEPS.length }}>
        {STORY_STEPS.map((x, idx) => (
          <button
            key={idx}
            className={`${step === idx ? 'active' : ''} ${idx < step ? 'passed' : ''}`}
            onClick={() => { setStep(idx); setIsPlaying(false) }}
          >
            <i>{idx < step ? '✓' : idx + 1}</i>
            <span>{x.title.split('：')[0].split('(')[0].trim()}</span>
          </button>
        ))}
      </nav>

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

        <div className="story-visual">
          <IpStoryVisual stageIndex={step} />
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

function BitGrid({ bits, prefix }) {
  return (
    <div className="ip-bits" style={{ display: 'grid', gridTemplateColumns: 'repeat(32, 1fr)', gap: '3px', margin: '20px 0' }}>
      {bits.split('').map((b, i) => (
        <div
          key={i}
          style={{
            height: '60px',
            borderRadius: '4px',
            background: i < prefix ? '#2563eb' : '#ee6c4d',
            color: '#fff',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative'
          }}
        >
          <span style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>{b}</span>
          {i === prefix - 1 && (
            <b style={{ position: 'absolute', bottom: '-22px', fontSize: '0.72rem', color: '#ee6c4d', whiteSpace: 'nowrap', fontStyle: 'normal' }}>
              /{prefix} 边界
            </b>
          )}
        </div>
      ))}
    </div>
  )
}

function Result({ label, value, wide }) {
  return (
    <div className={wide ? 'wide' : ''} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px', textAlign: 'center' }}>
      <span style={{ fontSize: '0.82rem', color: '#64748b' }}>{label}</span>
      <strong style={{ display: 'block', fontSize: '1.2rem', color: '#1e293b', marginTop: '4px' }}>{value}</strong>
    </div>
  )
}

function subnet(parts, prefix) {
  const value = parts.reduce((n, x) => ((n << 8) | x) >>> 0, 0)
  const mask = (0xffffffff << (32 - prefix)) >>> 0
  const network = (value & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const total = 2 ** (32 - prefix)
  return {
    bits: value.toString(2).padStart(32, '0'),
    mask: toIp(mask),
    network: toIp(network),
    broadcast: toIp(broadcast),
    first: toIp((network + 1) >>> 0),
    last: toIp((broadcast - 1) >>> 0),
    total,
    usable: Math.max(0, total - 2)
  }
}

function toIp(n) {
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

export default function IpSubnetExperiment({ experiment, input, review }) {
  const [text, setText] = useState('192.168.10.37')
  const [ip, setIp] = useState([192, 168, 10, 37])
  const [prefix, setPrefix] = useState(input?.prefix ?? 24)

  const info = useMemo(() => subnet(ip, prefix), [ip, prefix])

  function apply() {
    const parts = text.trim().split('.').map(Number)
    if (parts.length === 4 && parts.every(x => Number.isInteger(x) && x >= 0 && x <= 255)) {
      setIp(parts)
    }
  }

  return (
    <>
      <ExperimentHeader experiment={experiment} eyebrow="计算机网络实验 03 · 网络层" />

      {/* 动画导学区 */}
      <IpStory />

      {/* 自由探索交互实验室 */}
      {review}<div className="explore-heading">
        <span>自由探索 · 拖动网络位与主机位边界</span>
        <h2>IPv4 子网划分与 CIDR 掩码实验室</h2>
        <p>输入任意 IPv4 地址并调整 CIDR 前缀斜杠，实时观察 32 位二进制切分与子网地址空间分布。</p>
      </div>

      <div className="lab-layout ip-layout" style={{ gridTemplateColumns: '320px 1fr' }}>
        <aside className="control-panel">
          <div className="panel-title">
            <span>子网划分参数</span>
            <i>IPv4 / CIDR</i>
          </div>

          <label className="field-block">
            <span>IPv4 地址输入</span>
            <small style={{ fontSize: '0.8rem', color: '#64748b' }}>使用标准点分十进制，例如 192.168.10.37</small>
            <input
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') apply() }}
              style={{ padding: '8px', fontSize: '0.95rem', borderRadius: '6px', fontWeight: 'bold' }}
            />
          </label>

          <button className="tree-play" onClick={apply}>
            应用 IP 地址
          </button>

          <label className="range-field" style={{ marginTop: '14px' }}>
            <span>
              <b style={{ fontSize: '0.95rem' }}>CIDR 掩码前缀</b>
              <i style={{ fontSize: '1.15rem', color: '#2563eb' }}>/{prefix}</i>
            </span>
            <small style={{ fontSize: '0.8rem', color: '#64748b' }}>
              前 {prefix} 位属于网络号，后 {32 - prefix} 位属于主机号
            </small>
            <input type="range" min="8" max="30" value={prefix} onChange={e => setPrefix(Number(e.target.value))} />
          </label>

          <div className="ip-presets" style={{ marginTop: '12px' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>典型常用前缀</span>
            <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
              {[16, 20, 24, 26, 28].map(x => (
                <button
                  className={prefix === x ? 'active' : ''}
                  key={x}
                  onClick={() => setPrefix(x)}
                  style={{ flex: 1, padding: '6px 0', borderRadius: '4px', fontWeight: 'bold' }}
                >
                  /{x}
                </button>
              ))}
            </div>
          </div>

          <div className="live-explanation" style={{ marginTop: '14px', background: '#f8fafc', borderLeft: '4px solid #2563eb', padding: '12px 14px', borderRadius: '6px' }}>
            <span style={{ fontSize: '0.85rem', color: '#2563eb', fontWeight: 'bold' }}>当前划分概要</span>
            <strong style={{ display: 'block', fontSize: '1.1rem', margin: '4px 0', color: '#1e293b' }}>
              {info.network} /{prefix}
            </strong>
            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0 }}>
              总地址容量 {info.total.toLocaleString()} 个，可用终端主机数为 <strong>{info.usable.toLocaleString()}</strong> 个。
            </p>
          </div>
        </aside>

        <section className="visual-panel ip-visual">
          <div className="visual-toolbar">
            <div>
              <strong style={{ fontSize: '1.1rem' }}>32 位地址二进制切刀图</strong>
              <span style={{ fontSize: '0.85rem' }}>蓝色：网络位 · 橙色：主机位 · 每 8 位为一个点分段</span>
            </div>
            <span className="source-chip" style={{ fontSize: '0.9rem' }}>/{prefix} 前缀</span>
          </div>

          <BitGrid bits={info.bits} prefix={prefix} />

          <div className="ip-decimal-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', margin: '30px 0 20px' }}>
            {ip.map((x, i) => (
              <React.Fragment key={i}>
                <div style={{ minWidth: '130px', padding: '14px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>第 {i + 1} 字节</span>
                  <strong style={{ fontSize: '1.4rem', color: '#1e293b', display: 'block', margin: '2px 0' }}>{x}</strong>
                  <code style={{ fontSize: '0.88rem', color: '#2563eb', fontWeight: 'bold' }}>{x.toString(2).padStart(8, '0')}</code>
                </div>
                {i < 3 && <b style={{ fontSize: '1.6rem', color: '#94a3b8' }}>.</b>}
              </React.Fragment>
            ))}
          </div>

          <div className="ip-results" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            <Result label="子网掩码 (Subnet Mask)" value={info.mask} />
            <Result label="网络地址 (Network Address)" value={info.network} />
            <Result label="广播地址 (Broadcast Address)" value={info.broadcast} />
            <Result label="可用终端主机 IP 范围" value={`${info.first} — ${info.last}`} wide />
          </div>

          <div className="ip-formula" style={{ marginTop: '14px', background: '#f8fafc', borderLeft: '4px solid #2563eb', padding: '12px 16px', borderRadius: '6px' }}>
            <span style={{ fontSize: '0.88rem', color: '#2563eb', fontWeight: 'bold' }}>路由运算法则</span>
            <div style={{ fontFamily: 'monospace', fontSize: '0.92rem', color: '#334155', marginTop: '4px' }}>
              网络地址 = IP 地址 AND 子网掩码 &nbsp;|&nbsp; 广播地址 = 网络地址 OR 反掩码 (~Mask)
            </div>
          </div>
        </section>
      </div>

      <LearningCycle
        experimentId="ip-subnet"
        prediction={{
          question: '把前缀从 /24 增大到 /26 后，单个子网可用主机数量通常怎样变化？',
          options: ['增加', '减少', '完全不变'],
          answer: '减少',
          explanation: '网络位由 24 位增加到 26 位，主机位由 8 位减少到 6 位，可用主机数由 254 锐减至 62 台。'
        }}
        operation={{
          title: '比较 /24 与 /26 的子网容量',
          instruction: '保持 IP 地址不变，分别点击快速前缀 /24 与 /26，观察网络地址、广播地址和可用主机范围的变化。'
        }}
        observation={`当前 ${info.network}/${prefix} 的广播地址为 ${info.broadcast}，可用主机范围 ${info.first} 至 ${info.last}（共 ${info.usable} 台）。`}
        summaryPrompt="CIDR 前缀变大时，子网数量和每个子网的主机容量如何变化？为什么 /31 通常用于路由器点对点链路？"
      />
    </>
  )
}
