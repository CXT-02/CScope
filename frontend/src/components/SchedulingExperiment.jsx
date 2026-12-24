import { Frames, Scene, Cells } from './StoryFrames'
import React, { useEffect, useMemo, useState } from 'react'
import { ExperimentHeader } from './AttentionExperiment'
import LearningCycle from './LearningCycle'
import TheoryPrimer from './TheoryPrimer'

const initialProcesses = [
  { id: 'P1', arrival: 0, burst: 6 },
  { id: 'P2', arrival: 0, burst: 3 },
  { id: 'P3', arrival: 0, burst: 8 },
  { id: 'P4', arrival: 0, burst: 2 }
]
const staggeredProcesses = [
  { id: 'P1', arrival: 0, burst: 6 },
  { id: 'P2', arrival: 2, burst: 3 },
  { id: 'P3', arrival: 4, burst: 8 },
  { id: 'P4', arrival: 6, burst: 2 }
]
const colors = ['#6558e8', '#159a83', '#ee6c4d', '#3977c3']

function scheduleProcesses(processes, algorithm, quantum) {
  const n = processes.length
  let timeline = []
  let currentTime = 0

  if (algorithm === 'fcfs') {
    const queue = [...processes].sort((a, b) => a.arrival - b.arrival || a.id.localeCompare(b.id))
    queue.forEach((p) => {
      if (currentTime < p.arrival) {
        timeline.push({ id: 'IDLE', start: currentTime, end: p.arrival, isIdle: true })
        currentTime = p.arrival
      }
      timeline.push({ ...p, start: currentTime, end: currentTime + p.burst })
      currentTime += p.burst
    })
  } else if (algorithm === 'sjf') {
    const remaining = processes.map((p) => ({ ...p, completed: false }))
    let completedCount = 0
    while (completedCount < n) {
      const available = remaining.filter((p) => !p.completed && p.arrival <= currentTime)
      if (available.length === 0) {
        const nextArrival = Math.min(...remaining.filter((p) => !p.completed).map((p) => p.arrival))
        timeline.push({ id: 'IDLE', start: currentTime, end: nextArrival, isIdle: true })
        currentTime = nextArrival
        continue
      }
      available.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival)
      const chosen = available[0]
      timeline.push({ ...chosen, start: currentTime, end: currentTime + chosen.burst })
      currentTime += chosen.burst
      chosen.completed = true
      completedCount++
    }
  } else {
    // RR 时间片轮转算法
    const procMap = processes.map((p) => ({ ...p, remaining: p.burst }))
    let readyQueue = []
    let completedCount = 0
    const sorted = [...procMap].sort((a, b) => a.arrival - b.arrival)
    let arrivedIdx = 0

    while (completedCount < n) {
      while (arrivedIdx < sorted.length && sorted[arrivedIdx].arrival <= currentTime) {
        readyQueue.push(sorted[arrivedIdx])
        arrivedIdx++
      }

      if (readyQueue.length === 0) {
        if (arrivedIdx < sorted.length) {
          const nextTime = sorted[arrivedIdx].arrival
          timeline.push({ id: 'IDLE', start: currentTime, end: nextTime, isIdle: true })
          currentTime = nextTime
          continue
        } else {
          break
        }
      }

      const current = readyQueue.shift()
      const slice = Math.min(quantum, current.remaining)
      timeline.push({ ...current, start: currentTime, end: currentTime + slice })
      currentTime += slice
      current.remaining -= slice

      while (arrivedIdx < sorted.length && sorted[arrivedIdx].arrival <= currentTime) {
        readyQueue.push(sorted[arrivedIdx])
        arrivedIdx++
      }

      if (current.remaining > 0) {
        readyQueue.push(current)
      } else {
        completedCount++
      }
    }
  }

  const completionMap = {}
  timeline.forEach((block) => {
    if (!block.isIdle) {
      completionMap[block.id] = block.end
    }
  })

  const processStats = processes.map((p) => {
    const comp = completionMap[p.id] ?? (p.arrival + p.burst)
    const turnaround = comp - p.arrival
    const waiting = turnaround - p.burst
    const weightedTurnaround = (turnaround / p.burst).toFixed(2)
    return {
      ...p,
      completion: comp,
      turnaround,
      waiting,
      weightedTurnaround,
    }
  })

  const avgWait = processStats.reduce((acc, p) => acc + p.waiting, 0) / n
  const avgTurnaround = processStats.reduce((acc, p) => acc + p.turnaround, 0) / n
  const avgWeightedTurnaround = processStats.reduce((acc, p) => acc + Number(p.weightedTurnaround), 0) / n
  const validBlocks = timeline.filter((b) => !b.isIdle)
  const contextSwitches = validBlocks.filter((block,i) => i > 0 && block.id !== validBlocks[i-1].id).length

  const waitSum = processStats.reduce((a, b) => a + b.waiting, 0)
  const turnaroundSum = processStats.reduce((a, b) => a + b.turnaround, 0)
  const waitFormula = `(${processStats.map((p) => `${p.id}:${p.waiting}`).join(' + ')}) ÷ ${n} = ${waitSum} ÷ ${n} = ${avgWait.toFixed(2)}`
  const turnaroundFormula = `(${processStats.map((p) => `${p.id}:${p.turnaround}`).join(' + ')}) ÷ ${n} = ${turnaroundSum} ÷ ${n} = ${avgTurnaround.toFixed(2)}`

  return {
    timeline,
    total: currentTime,
    processStats,
    averageWait: avgWait,
    averageTurnaround: avgTurnaround,
    averageWeightedTurnaround: avgWeightedTurnaround,
    contextSwitches,
    waitFormula,
    turnaroundFormula,
  }
}

const SCHED_STORY = [
  ['进程五状态与生命周期', '进程的一生在创建、就绪、运行、阻塞和终止中流转', 'PCB 是进程在系统中的唯一身份证，CPU 调度器负责在就绪与运行态之间做分派。'],
  ['FCFS 护航效应', '先来先服务实现简单，但长作业会阻塞短作业', '长进程霸占 CPU 时，后续所有短任务只能苦苦排队，严重拉高平均等待时间。'],
  ['SJF 最优等待', '优先执行短任务，平均等待时间数学最优', '让短任务先完成能迅速释放等待压力，但可能引发长任务饥饿。'],
  ['时间片轮转 (RR)', '时钟中断定时打断，每个进程轮流分派一小段', '保证交互式桌面的极佳响应速度，消除饥饿风险，但伴随上下文切换。'],
  ['时间片大小权衡', '时间片过大变 FCFS，过小则切换开销吞噬算力', '调度策略永远是在公平响应度、切换开销与系统吞吐量之间的动态博弈。'],
  ['三大策略全景竞速', '用同一组进程，同屏透视甘特图时序与等待时间', '直观透视不同调度哲学在相同工作负载下的取舍与差异。']
]

function schedStoryText(step) {
  return [
    '进程是系统资源分配和调度的基本单位。操作系统用“五状态模型”刻画其生命周期：①创建态(New)：申请并初始化 PCB；②就绪态(Ready)：万事俱备只欠 CPU；③执行态(Running)：独占单核运算；④阻塞态(Blocked)：等待 I/O 或锁资源；⑤终止态(Terminated)：执行完毕回收资源。调度器负责就绪与运行之间的分派与时钟轮转。',
    'FCFS 像超市排队一样按到达先后处理。若排在第一位的是超长作业（如大文件解压），后面只需 0.1 秒的按键响应进程都会被死死堵在就绪队列中，这就是著名的护航效应（Convoy Effect）。',
    '短作业优先（SJF）依据贪心思想，让短进程先执行并迅速退出。由于短任务在前面早早结束，减少了后续大量任务的连带等待时间，当所有作业同时到达且时长已知时，能使平均等待时间最短。',
    '时间片轮转（Round Robin）为分时系统而生。CPU 设定硬件时钟中断，每隔固定的时间片（Quantum）就强行剥夺当前进程的 CPU，将其移回队列尾部并切换下一个，绝不让单个任务霸屏。',
    '时间片绝非越小越好。若时间片设为 1 微秒，CPU 将把大部分精力耗费在保存/恢复寄存器与 PCB 的上下文切换（Context Switch）上；若设为无限大，则退化为迟钝的 FCFS。通常设为 10ms~100ms。',
    '没有绝对完美的单一算法。FCFS 适合后台批处理，SJF 适合已知时长的特定流水线，而现代 Linux/Windows 则采用综合了优先级与多级反馈队列（MLFQ）的混合调度体系。'
  ][step]
}

function SchedulingStory() {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => {
      setStep((v) => {
        if (v === SCHED_STORY.length - 1) {
          setPlaying(false)
          return v
        }
        return v + 1
      })
    }, [8500,5000,5000,16800,7800,7800][step])
    return () => clearTimeout(t)
  }, [playing, step])

  return (
    <section className="transformer-story sched-story">
      <header className="story-intro">
        <div>
          <span className="story-kicker">动画导学 · CPU 进程调度原理</span>
          <h2>多进程争抢单核 CPU 时，谁应该先运行？</h2>
          <p>从单核就绪队列、FCFS 护航效应，到 SJF 贪心破局与时间片轮转（RR），直观透视甘特图与等待时间的调度本质。</p>
        </div>
        <div className="sched-story-badge">
          <span>调度核心机制</span>
          <strong>Ready ➔ Running ➔ Done</strong>
          <small>分派 · 上下文切换 · 时间片</small>
        </div>
      </header>

      <nav className="story-timeline" style={{ '--story-steps': SCHED_STORY.length }}>
        {SCHED_STORY.map((x, i) => (
          <button
            key={x[0]}
            type="button"
            className={`${step === i ? 'active' : ''} ${i < step ? 'passed' : ''}`}
            onClick={() => {
              setStep(i)
              setPlaying(false)
            }}
          >
            <i>{i < step ? '✓' : i + 1}</i>
            <span>{x[0]}</span>
          </button>
        ))}
      </nav>

      <div className="story-stage" key={step}>
        <div className="story-copy">
          <span>0{step + 1} · {step === 0 ? '资源竞争' : step === 1 ? 'FCFS 瓶颈' : step === 2 ? 'SJF 贪心' : step === 3 ? 'RR 轮转' : step === 4 ? '权衡博弈' : '全景竞速'}</span>
          <h3>{SCHED_STORY[step][1]}</h3>
          <p>{schedStoryText(step)}</p>
          <aside>
            <strong>为什么重要？</strong>
            <p>{SCHED_STORY[step][2]}</p>
          </aside>
        </div>

        <div className="story-visual sched-story-canvas">
          <SchedulingStoryVisual step={step} />
        </div>
      </div>

      <footer className="story-controls">
        <button type="button" disabled={!step} onClick={() => setStep(step - 1)}>← 上一步</button>
        <button type="button" className="story-play" onClick={() => {
          if (step === SCHED_STORY.length - 1) setStep(0)
          setPlaying((v) => !v)
        }}>
          {playing ? '暂停讲解' : '▶ 自动播放'}
        </button>
        <button type="button" disabled={step === SCHED_STORY.length - 1} onClick={() => setStep(step + 1)}>下一步 →</button>
      </footer>
    </section>
  )
}

function SchedulingStoryVisual({ step }) {
  if (step === 0) {
    const states = ['创建','就绪','执行','阻塞','就绪','执行','终止']
    const events = ['建立 PCB','进入就绪队列','分派 CPU','等待 I/O','I/O 完成','重新获得 CPU','释放资源']
    return <Frames count={states.length}>{i=>
      <Scene title={events[i]} value={states[i]+'态'} note={i===4?'唤醒只代表可以运行，接下来还需要等待调度。':'跟踪同一进程，观察它如何在队列和 CPU 之间转移。'}>
        <Cells items={['创建','就绪','执行','阻塞','终止']} active={[0,1,2,3,1,2,4][i]}/>
        <Cells items={['P1',i===2||i===5?'占用 CPU':'未占用 CPU']} active={0}/>
      </Scene>
    }</Frames>
  }
  const jobs = [24,2,3].map((burst,i)=>({id:'P'+(i+1),burst,arrival:0}))
  const variants = [[],['fcfs'],['sjf'],['rr'],['rr','rr','rr'],['fcfs','sjf','rr']][step]
  const runs = variants.map((algo,i)=>scheduleProcesses(jobs,algo,step===4?[1,4,24][i]:2))
  const compare = step>=4
  return <Frames key={step} count={compare ? 3 : runs[0].timeline.length} delay={compare?2200:1050}>{i=>{
    const k=compare?i:0, run=runs[k], current=compare?null:run.timeline[i]
    const title=variants[k].toUpperCase()+(variants[k]==='rr'?' · 时间片 '+(step===4?[1,4,24][i]:2)+' s':'')
    return <Scene title={title} value={current?current.id+' · '+current.start+'–'+current.end+' s':'平均等待 '+run.averageWait.toFixed(2)+' s'}
      note={step===4?'观察不同时间片下的切换次数。此例未计入切换耗时。':current?'三个进程同时到达，执行时间依次为 24、2、3 秒。条带的位置表示实际执行时间。':'对同一批进程，比较首次响应与平均等待时间。'}>
      {jobs.map(job=><div key={job.id} className="job-row">
        <b>{job.id}</b><div>{run.timeline.map((t,j)=> t.id===job.id &&
          <i key={j} className={compare||j===i?'lit':''} style={{left:t.start/run.total*100+'%',width:(t.end-t.start)/run.total*100+'%'}}/>)}</div>
        <span>{job.burst}s</span>
      </div>)}
      <span>{compare?'切换 '+run.contextSwitches+' 次':'平均等待 '+run.averageWait.toFixed(2)+' s'}</span>
    </Scene>
  }}</Frames>
}

function ProcessFiveStateLab() {
  const [procs, setProcs] = useState([
    {
      pid: 101,
      name: 'P1 (代码编译)',
      state: 'ready', // 'new' | 'ready' | 'running' | 'blocked' | 'terminated'
      pc: '0x00401200',
      registers: { ax: 24, bx: 10, sp: '0x7FF4' },
      priority: 2,
      totalBurst: 8,
      remainingBurst: 5,
      waitCount: 2,
      blockReason: null,
    },
    {
      pid: 102,
      name: 'P2 (浏览器标签)',
      state: 'ready',
      pc: '0x00402480',
      registers: { ax: 3, bx: 128, sp: '0x7FE0' },
      priority: 1,
      totalBurst: 4,
      remainingBurst: 4,
      waitCount: 1,
      blockReason: null,
    },
    {
      pid: 103,
      name: 'P3 (音频渲染)',
      state: 'running',
      pc: '0x00403110',
      registers: { ax: 105, bx: 88, sp: '0x7FD8' },
      priority: 1,
      totalBurst: 10,
      remainingBurst: 7,
      waitCount: 0,
      blockReason: null,
    },
    {
      pid: 104,
      name: 'P4 (数据库拉取)',
      state: 'blocked',
      pc: '0x004040A0',
      registers: { ax: 0, bx: 512, sp: '0x7FB0' },
      priority: 3,
      totalBurst: 6,
      remainingBurst: 3,
      waitCount: 4,
      blockReason: '等待磁盘读取数据块 #108',
    },
  ])

  const [selectedPid, setSelectedPid] = useState(103)
  const [logs, setLogs] = useState([
    { time: '00:00', text: '五状态进程管理模型就绪：就绪队列 2 个，执行态 1 个 (P3)，阻塞态 1 个 (P4)。', type: 'info' }
  ])

  const addLog = (text, type = 'info') => {
    const time = new Date().toTimeString().split(' ')[0]
    setLogs(prev => [{ time, text, type }, ...prev.slice(0, 18)])
  }

  const selectedProc = procs.find(p => p.pid === selectedPid) || procs[0]

  // 1. 创建新进程 (fork)
  const handleCreate = () => {
    const nextPid = Math.max(...procs.map(p => p.pid), 100) + 1
    const bursts = [4, 6, 8, 12]
    const chosenBurst = bursts[Math.floor(Math.random() * bursts.length)]
    const newP = {
      pid: nextPid,
      name: `P${nextPid} (新任务)`,
      state: 'new',
      pc: '0x00405000',
      registers: { ax: 0, bx: 0, sp: '0x7FA0' },
      priority: Math.floor(Math.random() * 3) + 1,
      totalBurst: chosenBurst,
      remainingBurst: chosenBurst,
      waitCount: 0,
      blockReason: null,
    }

    setProcs(prev => [...prev, newP])
    setSelectedPid(nextPid)
    addLog(`[fork] 操作系统创建进程 P${nextPid}，分配 PCB 结构，进入创建态 (NEW)`, 'info')

    // 600ms 后自动提交进就绪队列 (Admit)
    setTimeout(() => {
      setProcs(prev => prev.map(p => p.pid === nextPid ? { ...p, state: 'ready' } : p))
      addLog(`[Admit] 进程 P${nextPid} 所需内存与 PCB 初始化完毕，提交至就绪队列 (READY)`, 'success')
    }, 600)
  }

  // 2. 调度分派 (Dispatch)
  const handleDispatch = () => {
    const running = procs.find(p => p.state === 'running')
    if (running) {
      addLog(`[调度受阻] CPU 核心已被 ${running.name} 独占！请先触发时间片用完 (Timeout) 或 I/O 阻塞 (Block)。`, 'warning')
      return
    }

    const readyProc = procs.find(p => p.state === 'ready')
    if (!readyProc) {
      addLog('[就绪队列为空] 没有处于就绪态的进程可供调度分派。', 'warning')
      return
    }

    setProcs(prev => prev.map(p => p.pid === readyProc.pid ? { ...p, state: 'running' } : p))
    setSelectedPid(readyProc.pid)
    addLog(`[Dispatch] 调度程序选中 ${readyProc.name}，分配单核 CPU，状态切换为 RUNNING！`, 'success')
  }

  // 3. 时钟中断 / 时间片耗尽 (Timeout)
  const handleTimeout = () => {
    const running = procs.find(p => p.state === 'running')
    if (!running) {
      addLog('[无执行进程] 当前 CPU 处于空闲 IDLE 状态，无时间片中断。', 'warning')
      return
    }

    setProcs(prev => prev.map(p => {
      if (p.pid === running.pid) {
        return {
          ...p,
          state: 'ready',
          pc: `0x0040${Math.floor(Math.random() * 8000 + 1000).toString(16)}`,
          registers: { ...p.registers, ax: p.registers.ax + 1 }
        }
      }
      return p
    }))
    addLog(`[Timeout] 硬件时钟中断！${running.name} 时间片耗尽，剥离 CPU，重回就绪队列尾部 (READY)。`, 'info')
  }

  // 4. 发起 I/O 阻塞 (Block)
  const handleBlock = () => {
    const running = procs.find(p => p.state === 'running')
    if (!running) {
      addLog('[无执行进程] 只有正在运行的进程才能发起 I/O 系统调用。', 'warning')
      return
    }

    setProcs(prev => prev.map(p => {
      if (p.pid === running.pid) {
        return {
          ...p,
          state: 'blocked',
          blockReason: '等待磁盘读入数据块 (read syscall)'
        }
      }
      return p
    }))
    addLog(`[Event Wait] ${running.name} 发起 I/O 系统调用，主动让出 CPU，进入阻塞态 (BLOCKED)。`, 'warning')
  }

  // 5. I/O 中断唤醒 (Wakeup)
  const handleWakeup = () => {
    const blockedProc = procs.find(p => p.state === 'blocked')
    if (!blockedProc) {
      addLog('[无阻塞进程] 当前阻塞队列为空，无进程等待唤醒。', 'warning')
      return
    }

    setProcs(prev => prev.map(p => {
      if (p.pid === blockedProc.pid) {
        return { ...p, state: 'ready', blockReason: null }
      }
      return p
    }))
    addLog(`[Event Occurs] 磁盘外设发送 I/O 中断！数据已就绪，唤醒 ${blockedProc.name} 进入就绪队列 (READY)！`, 'success')
  }

  // 6. 进程正常退出终止 (Exit)
  const handleExit = () => {
    const running = procs.find(p => p.state === 'running')
    if (!running) {
      addLog('[无执行进程] 当前没有正在运行的进程可供退出。', 'warning')
      return
    }

    setProcs(prev => prev.map(p => {
      if (p.pid === running.pid) {
        return { ...p, state: 'terminated', remainingBurst: 0 }
      }
      return p
    }))
    addLog(`[Release] ${running.name} 调用 exit(0) 执行结束，转入终止态 (TERMINATED)，操作系统回收物理资源与 PCB。`, 'info')
  }

  // 7. 单步推进时钟周期 (Clock Tick)
  const handleTick = () => {
    let message = ''
    setProcs(prev => {
      return prev.map(p => {
        if (p.state === 'running') {
          const nextRemain = Math.max(0, p.remainingBurst - 1)
          if (nextRemain === 0) {
            message = `[时钟节拍] ${p.name} 计算全部完毕，调用 exit() 进入 TERMINATED 终止态！`
            return { ...p, state: 'terminated', remainingBurst: 0 }
          }
          message = `[时钟节拍] ${p.name} 消耗 1 单位 CPU 算力，剩余需求: ${nextRemain}`
          return { ...p, remainingBurst: nextRemain }
        }
        if (p.state === 'ready') {
          return { ...p, waitCount: p.waitCount + 1 }
        }
        return p
      })
    })
    if (message) addLog(message, 'info')
  }

  const handleReset = () => {
    setProcs([
      {
        pid: 101,
        name: 'P1 (代码编译)',
        state: 'ready',
        pc: '0x00401200',
        registers: { ax: 24, bx: 10, sp: '0x7FF4' },
        priority: 2,
        totalBurst: 8,
        remainingBurst: 5,
        waitCount: 2,
        blockReason: null,
      },
      {
        pid: 102,
        name: 'P2 (浏览器标签)',
        state: 'ready',
        pc: '0x00402480',
        registers: { ax: 3, bx: 128, sp: '0x7FE0' },
        priority: 1,
        totalBurst: 4,
        remainingBurst: 4,
        waitCount: 1,
        blockReason: null,
      },
      {
        pid: 103,
        name: 'P3 (音频渲染)',
        state: 'running',
        pc: '0x00403110',
        registers: { ax: 105, bx: 88, sp: '0x7FD8' },
        priority: 1,
        totalBurst: 10,
        remainingBurst: 7,
        waitCount: 0,
        blockReason: null,
      },
      {
        pid: 104,
        name: 'P4 (数据库拉取)',
        state: 'blocked',
        pc: '0x004040A0',
        registers: { ax: 0, bx: 512, sp: '0x7FB0' },
        priority: 3,
        totalBurst: 6,
        remainingBurst: 3,
        waitCount: 4,
        blockReason: '等待磁盘读取数据块 #108',
      },
    ])
    setSelectedPid(103)
    addLog('已重置五状态模型到初始状态。', 'info')
  }

  const newPool = procs.filter(p => p.state === 'new')
  const readyPool = procs.filter(p => p.state === 'ready')
  const runningPool = procs.filter(p => p.state === 'running')
  const blockedPool = procs.filter(p => p.state === 'blocked')
  const terminatedPool = procs.filter(p => p.state === 'terminated')

  return (
    <>
      <div className="explore-heading">
        <span>自由探索 · 进程五状态转换与 PCB 演进</span>
        <h2>进程五状态生命周期沙盘 (Process Lifecycle)</h2>
        <p>
          创建态 (New)、就绪态 (Ready)、执行态 (Running)、阻塞态 (Blocked) 与终止态 (Terminated) 的全流向可交互推演；点击任意进程卡片实时透视其 PCB 核心字段。
        </p>
      </div>

      <div className="lab-layout" style={{ gridTemplateColumns: '320px 1fr' }}>
        {/* 左侧控制台 */}
        <aside className="control-panel">
          <div className="panel-title">
            <span>状态机事件触发器</span>
            <i>系统调用与中断</i>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button
              className="btn btn-primary"
              style={{ padding: '9px 12px', fontSize: '0.88rem', fontWeight: 'bold' }}
              onClick={handleCreate}
            >
              ＋ 创建新进程 (fork ➔ New)
            </button>

            <button
              className="btn btn-success"
              style={{ padding: '9px 12px', fontSize: '0.88rem', fontWeight: 'bold', background: '#10b981', color: '#fff', border: 'none' }}
              onClick={handleDispatch}
            >
              ➔ 调度分派 (Dispatch ➔ Running)
            </button>

            <button
              className="btn btn-warning"
              style={{ padding: '9px 12px', fontSize: '0.88rem', fontWeight: 'bold', background: '#f59e0b', color: '#1e293b', border: 'none' }}
              onClick={handleTimeout}
            >
              ⏱️ 时钟中断 (Timeout ➔ Ready)
            </button>

            <button
              className="btn btn-danger"
              style={{ padding: '9px 12px', fontSize: '0.88rem', fontWeight: 'bold', background: '#ef4444', color: '#fff', border: 'none' }}
              onClick={handleBlock}
            >
              ⏳ 发起 I/O 阻塞 (Wait ➔ Blocked)
            </button>

            <button
              className="btn btn-secondary"
              style={{ padding: '9px 12px', fontSize: '0.88rem', fontWeight: 'bold', background: '#0284c7', color: '#fff', border: 'none' }}
              onClick={handleWakeup}
            >
              ⚡ I/O 完成唤醒 (Wakeup ➔ Ready)
            </button>

            <button
              className="btn btn-secondary"
              style={{ padding: '9px 12px', fontSize: '0.88rem', fontWeight: 'bold', background: '#475569', color: '#fff', border: 'none' }}
              onClick={handleExit}
            >
              ✓ 进程正常退出 (Exit ➔ Terminated)
            </button>
          </div>

          <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px dashed #cbd5e1' }}>
            <button
              className="btn btn-secondary"
              style={{ width: '100%', padding: '9px', fontWeight: 'bold', background: '#334155', color: '#fff', border: 'none' }}
              onClick={handleTick}
            >
              ▶ 单步推进时钟 (CPU 时钟 +1)
            </button>
          </div>

          <div style={{ marginTop: '10px' }}>
            <button className="btn btn-secondary" style={{ width: '100%', padding: '8px' }} onClick={handleReset}>
              重置进程沙盘
            </button>
          </div>

          {/* 状态统计看板 */}
          <div style={{ marginTop: '14px', padding: '10px 12px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.82rem' }}>
            <div style={{ fontWeight: 'bold', color: '#334155', marginBottom: '6px' }}>系统进程状态概览</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', color: '#64748b' }}>
              <span>创建中: <b style={{ color: '#a855f7' }}>{newPool.length}</b></span>
              <span>就绪队列: <b style={{ color: '#10b981' }}>{readyPool.length}</b></span>
              <span>独占 CPU: <b style={{ color: '#f59e0b' }}>{runningPool.length}</b></span>
              <span>阻塞挂起: <b style={{ color: '#ef4444' }}>{blockedPool.length}</b></span>
              <span>已终止: <b style={{ color: '#64748b' }}>{terminatedPool.length}</b></span>
              <span>总进程数: <b>{procs.length}</b></span>
            </div>
          </div>
        </aside>

        {/* 右侧展示面板 */}
        <section className="visual-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="visual-toolbar">
            <div>
              <strong>五状态生命周期流向沙盘</strong>
              <span>点击任意进程卡片，可在下方实时透视其 PCB 详细结构。</span>
            </div>
            <span className="source-chip">当前聚焦: P{selectedProc ? selectedProc.pid : '—'}</span>
          </div>

          {/* 五状态沙盘地图 */}
          <div style={{ background: '#0a101d', border: '1.5px solid #1e293b', borderRadius: '10px', padding: '16px' }}>
            {/* 上部主干：NEW ➔ READY ⇄ RUNNING ➔ TERMINATED */}
            <div style={{ display: 'grid', gridTemplateColumns: '130px auto 1fr auto 160px auto 120px', gap: '6px', alignItems: 'center' }}>
              {/* 1. 创建态 NEW */}
              <div style={{ background: '#1e293b', border: '1.5px dashed #a855f7', borderRadius: '8px', padding: '10px 8px', minHeight: '120px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <strong style={{ color: '#a855f7', fontSize: '0.82rem' }}>创建态 NEW</strong>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{newPool.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {newPool.length === 0 ? (
                    <span style={{ fontSize: '0.72rem', color: '#64748b', textAlign: 'center', marginTop: '20px' }}>无新建任务</span>
                  ) : (
                    newPool.map(p => (
                      <div
                        key={p.pid}
                        onClick={() => setSelectedPid(p.pid)}
                        style={{
                          background: selectedPid === p.pid ? '#9333ea' : '#334155',
                          color: '#fff',
                          padding: '4px 6px',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          cursor: 'pointer',
                          textAlign: 'center'
                        }}
                      >
                        P{p.pid} 申请PCB中
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 连线 1: Admit */}
              <div style={{ textAlign: 'center', padding: '0 4px' }}>
                <span style={{ fontSize: '0.7rem', color: '#a855f7' }}>Admit</span>
                <div style={{ color: '#a855f7', fontWeight: 'bold' }}>➔</div>
              </div>

              {/* 2. 就绪态 READY */}
              <div style={{ background: '#1e293b', border: '2px solid #10b981', borderRadius: '8px', padding: '10px 8px', minHeight: '120px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <strong style={{ color: '#34d399', fontSize: '0.85rem' }}>就绪队列 (READY)</strong>
                  <span style={{ fontSize: '0.75rem', color: '#10b981' }}>{readyPool.length} 个进程</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {readyPool.length === 0 ? (
                    <span style={{ fontSize: '0.75rem', color: '#64748b', width: '100%', textAlign: 'center', marginTop: '20px' }}>就绪队列空闲</span>
                  ) : (
                    readyPool.map(p => (
                      <div
                        key={p.pid}
                        onClick={() => setSelectedPid(p.pid)}
                        style={{
                          background: selectedPid === p.pid ? '#059669' : '#0f172a',
                          border: `1.5px solid ${selectedPid === p.pid ? '#34d399' : '#334155'}`,
                          color: '#f8fafc',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          minWidth: '95px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <strong>P{p.pid}</strong>
                          <small style={{ color: '#94a3b8' }}>pri:{p.priority}</small>
                        </div>
                        <span style={{ fontSize: '0.7rem', color: '#93c5fd' }}>剩余需求:{p.remainingBurst}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 连线 2: 调度与超时双向 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'center', padding: '0 6px' }}>
                <div style={{ fontSize: '0.68rem', color: '#10b981' }}>分派 ➔</div>
                <div style={{ fontSize: '0.68rem', color: '#f59e0b' }}>⬅ 超时</div>
              </div>

              {/* 3. 执行态 RUNNING */}
              <div style={{ background: '#1e293b', border: '2px solid #f59e0b', borderRadius: '8px', padding: '10px 8px', minHeight: '120px', textAlign: 'center' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <strong style={{ color: '#fbbf24', fontSize: '0.85rem' }}>执行态 (RUNNING)</strong>
                  <span style={{ fontSize: '0.7rem', color: '#f59e0b' }}>单核 CPU 核心</span>
                </div>
                {runningPool.length > 0 ? (
                  <div
                    onClick={() => setSelectedPid(runningPool[0].pid)}
                    style={{
                      background: '#78350f',
                      border: '1.5px solid #f59e0b',
                      borderRadius: '6px',
                      padding: '8px',
                      cursor: 'pointer',
                      color: '#fff',
                      boxShadow: '0 0 12px rgba(245, 158, 11, 0.3)'
                    }}
                  >
                    <div style={{ fontWeight: 'bold', fontSize: '0.95rem' }}>{runningPool[0].name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#fde68a', marginTop: '2px' }}>
                      剩余算力需求: {runningPool[0].remainingBurst}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#cbd5e1', marginTop: '2px' }}>
                      PC: {runningPool[0].pc}
                    </div>
                  </div>
                ) : (
                  <div style={{ color: '#64748b', fontSize: '0.78rem', marginTop: '24px' }}>
                    CPU 空闲 (IDLE)
                  </div>
                )}
              </div>

              {/* 连线 3: 退出 */}
              <div style={{ textAlign: 'center', padding: '0 4px' }}>
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>exit()</span>
                <div style={{ color: '#64748b', fontWeight: 'bold' }}>➔</div>
              </div>

              {/* 5. 终止态 TERMINATED */}
              <div style={{ background: '#1e293b', border: '1.5px dashed #64748b', borderRadius: '8px', padding: '10px 8px', minHeight: '120px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <strong style={{ color: '#94a3b8', fontSize: '0.82rem' }}>终止态 EXIT</strong>
                  <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{terminatedPool.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {terminatedPool.length === 0 ? (
                    <span style={{ fontSize: '0.72rem', color: '#64748b', textAlign: 'center', marginTop: '20px' }}>无已结束进程</span>
                  ) : (
                    terminatedPool.map(p => (
                      <div
                        key={p.pid}
                        onClick={() => setSelectedPid(p.pid)}
                        style={{
                          background: selectedPid === p.pid ? '#475569' : '#0f172a',
                          color: '#94a3b8',
                          padding: '3px 6px',
                          borderRadius: '4px',
                          fontSize: '0.72rem',
                          cursor: 'pointer'
                        }}
                      >
                        P{p.pid} (已回收)
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* 下部：阻塞态 BLOCKED 与双向流 */}
            <div style={{ marginTop: '14px', background: '#0f172a', border: '1.5px solid #ef4444', borderRadius: '8px', padding: '10px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <strong style={{ color: '#f87171', fontSize: '0.85rem' }}>4. 阻塞态队列 (BLOCKED / WAITING)</strong>
                  <span style={{ fontSize: '0.75rem', color: '#fca5a5' }}>等待 I/O 或同步信号量，放弃 CPU</span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#38bdf8' }}>
                  流向准则: 执行态 ➔ 阻塞态 ➔ 唤醒回到就绪态 (禁止直接进执行态)
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', minHeight: '40px', alignItems: 'center' }}>
                {blockedPool.length === 0 ? (
                  <span style={{ fontSize: '0.78rem', color: '#64748b' }}>当前无阻塞进程</span>
                ) : (
                  blockedPool.map(p => (
                    <div
                      key={p.pid}
                      onClick={() => setSelectedPid(p.pid)}
                      style={{
                        background: selectedPid === p.pid ? '#991b1b' : '#1e293b',
                        border: '1.5px solid #ef4444',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        color: '#fef2f2',
                        fontSize: '0.8rem'
                      }}
                    >
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: '0.72rem', color: '#fca5a5', marginTop: '2px' }}>
                        {p.blockReason || '等待事件'}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* PCB (Process Control Block) 实时透视镜 */}
          {selectedProc && (
            <div style={{ background: '#fff', border: '1.5px solid #cbd5e1', borderRadius: '8px', padding: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <strong style={{ fontSize: '0.95rem', color: '#0f172a' }}>进程控制块 PCB 实时镜像 (PID: {selectedProc.pid})</strong>
                  <span style={{
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    fontWeight: 'bold',
                    background:
                      selectedProc.state === 'running' ? '#fef3c7' :
                      selectedProc.state === 'ready' ? '#ecfdf5' :
                      selectedProc.state === 'blocked' ? '#fee2e2' :
                      selectedProc.state === 'new' ? '#f3e8ff' : '#f1f5f9',
                    color:
                      selectedProc.state === 'running' ? '#b45309' :
                      selectedProc.state === 'ready' ? '#047857' :
                      selectedProc.state === 'blocked' ? '#b91c1c' :
                      selectedProc.state === 'new' ? '#7e22ce' : '#64748b'
                  }}>
                    当前状态: {selectedProc.state.toUpperCase()}
                  </span>
                </div>
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>进程名: {selectedProc.name}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', fontSize: '0.8rem' }}>
                <div style={{ background: '#f8fafc', padding: '8px', borderRadius: '6px' }}>
                  <span style={{ color: '#64748b', fontSize: '0.72rem' }}>程序计数器 (PC)</span>
                  <div style={{ fontFamily: 'monospace', fontWeight: 'bold', color: '#1e293b', marginTop: '2px' }}>
                    {selectedProc.pc}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '8px', borderRadius: '6px' }}>
                  <span style={{ color: '#64748b', fontSize: '0.72rem' }}>寄存器上下文快照</span>
                  <div style={{ fontFamily: 'monospace', fontWeight: 'bold', color: '#1e293b', marginTop: '2px' }}>
                    AX={selectedProc.registers.ax}, BX={selectedProc.registers.bx}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '8px', borderRadius: '6px' }}>
                  <span style={{ color: '#64748b', fontSize: '0.72rem' }}>栈指针 (SP) / 优先级</span>
                  <div style={{ fontFamily: 'monospace', fontWeight: 'bold', color: '#1e293b', marginTop: '2px' }}>
                    {selectedProc.registers.sp} · Pri {selectedProc.priority}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '8px', borderRadius: '6px' }}>
                  <span style={{ color: '#64748b', fontSize: '0.72rem' }}>执行与等待记账</span>
                  <div style={{ fontWeight: 'bold', color: '#1e293b', marginTop: '2px' }}>
                    已用 {selectedProc.totalBurst - selectedProc.remainingBurst} / 等待 {selectedProc.waitCount}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 内核事件流水日志 */}
          <div style={{ background: '#0f172a', borderRadius: '6px', padding: '12px 16px', color: '#f8fafc', fontFamily: 'monospace' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', borderBottom: '1px solid #334155', paddingBottom: '4px' }}>
              <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>操作系统内核事件流水 (Kernel Event Trace)</span>
              <span style={{ color: '#64748b', fontSize: '0.75rem' }}>原子调度日志</span>
            </div>
            <div style={{ maxHeight: '130px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {logs.map((l, i) => (
                <div key={i} style={{ fontSize: '0.8rem', lineHeight: '1.4' }}>
                  <span style={{ color: '#64748b', marginRight: '6px' }}>[{l.time}]</span>
                  <span style={{
                    color: l.type === 'error' ? '#f87171' :
                           l.type === 'warning' ? '#fbbf24' :
                           l.type === 'success' ? '#34d399' : '#93c5fd'
                  }}>
                    {l.text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

export default function SchedulingExperiment({ experiment, input, review }) {
  const [activeTab, setActiveTab] = useState(input ? 'scheduling' : 'lifecycle') // 'lifecycle' | 'scheduling'
  const [processes, setProcesses] = useState(() => input?.bursts.map((burst, i) => ({ id: 'P' + (i + 1), arrival: 0, burst })) ?? initialProcesses)
  const [algorithm, setAlgorithm] = useState(input ? 'sjf' : 'fcfs')
  const [quantum, setQuantum] = useState(2)
  const [arrivalMode, setArrivalMode] = useState('simultaneous') // 'simultaneous' | 'staggered'

  const result = useMemo(() => scheduleProcesses(processes, algorithm, quantum), [processes, algorithm, quantum])

  function updateBurst(index, burst) {
    setProcesses((current) => current.map((p, i) => i === index ? { ...p, burst: Math.max(1, burst) } : p))
  }

  function updateArrival(index, arrival) {
    setProcesses((current) => current.map((p, i) => i === index ? { ...p, arrival: Math.max(0, arrival) } : p))
  }

  function switchArrivalMode(mode) {
    setArrivalMode(mode)
    if (mode === 'simultaneous') {
      setProcesses((current) => current.map((p) => ({ ...p, arrival: 0 })))
    } else {
      setProcesses(current => current.map((p, i) => ({ ...p, arrival: staggeredProcesses[i].arrival })))
    }
  }

  return (
    <>
      <ExperimentHeader experiment={experiment} eyebrow="操作系统实验 01 · 进程管理与调度" />
      <SchedulingStory />
      <TheoryPrimer
        title="进程生命周期与 CPU 调度原理"
        intro="进程是操作系统分配资源与调度的核心实体。进程从创建到终止在五大状态间流转；当多个就绪进程争抢有限的 CPU 核心时，调度算法负责在响应度、等待时间与切换开销之间权衡。"
        formula="周转时间 = 完成时刻 − 到达时刻；等待时间 = 周转时间 − 实际运行时间"
        concepts={[
          { term: '五状态模型', description: '创建态(New)、就绪态(Ready)、执行态(Running)、阻塞态(Blocked)与终止态(Terminated)。' },
          { term: '进程控制块 (PCB)', description: '操作系统管理进程的核心数据结构，记录 PID、程序计数器 PC、通用寄存器快照与优先级。' },
          { term: '调度与切换', description: '调度器从就绪队列挑选进程投入 CPU，时钟中断或 I/O 等待触发上下文切换保存与恢复 PCB。' },
        ]}
        goal="先在五状态模型中观察进程在 New、Ready、Running、Blocked、Terminated 之间的转换与 PCB 演变，再深入甘特图对比 FCFS、SJF 与 RR 调度算法指标。"
      />

      {/* 模块模式切换 Tab */}
      <div className="number-tabs" style={{ maxWidth: '580px', margin: '24px 0 20px' }}>
        <button
          className={activeTab === 'lifecycle' ? 'active' : ''}
          onClick={() => setActiveTab('lifecycle')}
        >
          1. 进程五状态模型与 PCB
        </button>
        <button
          className={activeTab === 'scheduling' ? 'active' : ''}
          onClick={() => setActiveTab('scheduling')}
        >
          2. CPU 调度算法与甘特图
        </button>
      </div>

      {activeTab === 'lifecycle' && <ProcessFiveStateLab />}

      {activeTab === 'scheduling' && (
        <>
          {review}
          <div className="explore-heading">
            <span>自由探索 · 参数化甘特图时序实验</span>
            <h2>动态调整到达与运行时间，透视不同算法的指标计算</h2>
            <p>自定义各进程的到达时间 (Arrival) 与运行时间 (Burst)，观察实时甘特图时序、进程指标数据表与公式代入展开过程。</p>
          </div>

      <div className="lab-layout">
        <aside className="control-panel">
          <div className="panel-title">
            <span>调度参数配置</span>
            <i>{arrivalMode === 'simultaneous' ? '全部同时到达 (t=0)' : '错峰动态到达'}</i>
          </div>

          <div className="sched-mode-toggle-group">
            <button
              type="button"
              className={`mode-btn ${arrivalMode === 'simultaneous' ? 'active' : ''}`}
              onClick={() => switchArrivalMode('simultaneous')}
            >
              ⚡ 全部同时到达 (t=0)
            </button>
            <button
              type="button"
              className={`mode-btn ${arrivalMode === 'staggered' ? 'active' : ''}`}
              onClick={() => switchArrivalMode('staggered')}
            >
              ⏱️ 错峰动态到达
            </button>
          </div>

          <label className="field-block">
            <span>调度算法</span>
            <small>{algorithmHelp(algorithm)}</small>
            <select value={algorithm} onChange={(event) => setAlgorithm(event.target.value)}>
              <option value="fcfs">FCFS 先来先服务</option>
              <option value="sjf">SJF 短作业优先 (非抢占)</option>
              <option value="rr">RR 时间片轮转</option>
            </select>
          </label>

          {algorithm === 'rr' && (
            <label className="range-field">
              <span><b>时间片 Quantum</b><i>{quantum} 单位</i></span>
              <small>每个进程一次最多运行多久。越小越公平，但上下文切换通常越频繁。</small>
              <input type="range" min="1" max="5" value={quantum} onChange={(event) => setQuantum(Number(event.target.value))} />
            </label>
          )}

          <div className="process-editor enhanced-proc-editor">
            <div className="editor-title-row">
              <span>作业时序参数设置</span>
              <small>自由微调到达与运行耗时</small>
            </div>
            {processes.map((process, index) => (
              <div className="proc-edit-row" key={process.id}>
                <b className="proc-color-tag" style={{ background: colors[index] }}>{process.id}</b>
                <div className="proc-input-pair">
                  <label className="sub-input-label">
                    <span>到达</span>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={process.arrival}
                      onChange={(e) => updateArrival(index, Number(e.target.value))}
                    />
                  </label>
                  <label className="sub-input-label">
                    <span>运行</span>
                    <input
                      type="number"
                      min="1"
                      max="16"
                      value={process.burst}
                      onChange={(e) => updateBurst(index, Number(e.target.value))}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="live-explanation" key={`${algorithm}-${quantum}-${arrivalMode}`}>
            <span>当前策略分析</span>
            <strong>
              {algorithm === 'fcfs'
                ? '先来先服务：完全按到达时间排队，长任务霸占 CPU 时短任务等待时间长。'
                : algorithm === 'sjf'
                ? '短作业优先：在已到达的任务中挑选最短者，平均等待时间通常最低。'
                : `时间片轮转：每次最多轮流运行 ${quantum} 个时间片，兼顾各作业响应速度。`}
            </strong>
            <p>下方数据表会根据你的参数改动，实时更新每个作业的完成、周转与等待时间指标！</p>
          </div>
        </aside>

        <section className="visual-panel scheduling-panel">
          <div className="visual-toolbar">
            <div>
              <strong>CPU 调度甘特图 (Gantt Chart)</strong>
              <span>{algorithm.toUpperCase()} · 总完成时刻 {result.total} · 上下文切换 {result.contextSwitches} 次</span>
            </div>
          </div>

          {/* 顶部指标统计栏 */}
          <div className="metric-grid sched-metric-grid">
            <div className="metric-box-highlight">
              <span>平均等待时间</span>
              <strong>{result.averageWait.toFixed(2)}</strong>
              <small>各作业等待时长均值</small>
            </div>
            <div className="metric-box-highlight">
              <span>平均周转时间</span>
              <strong>{result.averageTurnaround.toFixed(2)}</strong>
              <small>从到达至完成全流程均值</small>
            </div>
            <div>
              <span>上下文切换</span>
              <strong>{result.contextSwitches} 次</strong>
              <small>进程切换保存/恢复开销</small>
            </div>
            <div>
              <span>CPU 总时长</span>
              <strong>{result.total} 单位</strong>
              <small>甘特图终点时间</small>
            </div>
          </div>

          {/* 甘特图渲染 */}
          <div className="gantt-wrap enhanced-gantt-wrap">
            <div className="gantt-chart">
              {result.timeline.map((block, index) => {
                const processIndex = processes.findIndex((p) => p.id === block.id)
                const widthPercent = result.total > 0 ? ((block.end - block.start) / result.total) * 100 : 0
                if (block.isIdle) {
                  return (
                    <div
                      key={`idle-${index}`}
                      className="gantt-block idle-block"
                      style={{ width: `${widthPercent}%` }}
                      title={`CPU 空闲: ${block.start} → ${block.end}`}
                    >
                      <strong>IDLE</strong>
                      <span>空闲 {block.end - block.start}</span>
                    </div>
                  )
                }
                return (
                  <div
                    key={`${block.id}-${index}`}
                    className="gantt-block"
                    style={{ width: `${widthPercent}%`, background: colors[processIndex] }}
                    title={`${block.id}: ${block.start} → ${block.end} (运行 ${block.end - block.start} 单位)`}
                  >
                    <strong>{block.id}</strong>
                    <span>{block.end - block.start}</span>
                  </div>
                )
              })}
            </div>
            <div className="gantt-axis">
              <span>0</span>
              {result.timeline.map((block, index) => (
                <span
                  key={`${block.id}-time-${index}`}
                  style={{ left: `${result.total > 0 ? (block.end / result.total) * 100 : 0}%` }}
                >
                  {block.end}
                </span>
              ))}
            </div>
          </div>

          {/* 1. 详细作业调度与执行数据表 */}
          <div className="sched-detail-table-container">
            <div className="table-caption-bar">
              <div className="table-title">
                <strong>📊 每个作业到达、运行、完成与等待时间明细表</strong>
                <span>根据甘特图执行时序实时精确计算</span>
              </div>
              <span className="table-mode-badge">{arrivalMode === 'simultaneous' ? '全部 t=0 同时到达' : '错峰动态到达'}</span>
            </div>

            <table className="sched-process-table">
              <thead>
                <tr>
                  <th>作业 / 进程</th>
                  <th>到达时间 (Arrival)</th>
                  <th>运行时间 (Burst)</th>
                  <th>完成时刻 (Completion)</th>
                  <th>周转时间 (Turnaround)</th>
                  <th>等待时间 (Waiting)</th>
                  <th>带权周转时间</th>
                </tr>
              </thead>
              <tbody>
                {result.processStats.map((p, idx) => (
                  <tr key={p.id}>
                    <td>
                      <div className="td-proc-cell">
                        <span className="dot" style={{ background: colors[idx] }} />
                        <strong>{p.id}</strong>
                      </div>
                    </td>
                    <td><span className="num-pill">{p.arrival}</span></td>
                    <td><span className="num-pill">{p.burst}</span></td>
                    <td><strong className="hl-num">{p.completion}</strong></td>
                    <td><span className="num-result">{p.turnaround}</span></td>
                    <td><strong className="hl-wait">{p.waiting}</strong></td>
                    <td><span>{p.weightedTurnaround}</span></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="summary-foot-row">
                  <td colSpan={4}><strong>平均统计均值 (Average Metrics)</strong></td>
                  <td><strong className="avg-val">{result.averageTurnaround.toFixed(2)}</strong></td>
                  <td><strong className="avg-val hl-wait-avg">{result.averageWait.toFixed(2)}</strong></td>
                  <td><strong>{result.averageWeightedTurnaround.toFixed(2)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* 2. 核心公式与代入展开过程板 */}
          <div className="sched-formulas-card">
            <div className="formulas-card-header">
              <strong>📐 进程调度核心计算公式与当前代入演算过程</strong>
              <span>考研与操作系统实验核心考点</span>
            </div>

            <div className="formulas-definitions-grid">
              <div className="formula-def-item">
                <span className="def-tag">周转时间 (Turnaround Time)</span>
                <code>周转时间 $T_i$ = 完成时刻 $C_i$ − 到达时刻 $A_i$</code>
                <small>作业从提交进入系统到完全结束的总历时</small>
              </div>

              <div className="formula-def-item">
                <span className="def-tag">等待时间 (Waiting Time)</span>
                <code>等待时间 $W_i$ = 周转时间 $T_i$ − 实际运行时间 $B_i$</code>
                <small>作业在就绪队列中排队等待 CPU 的累计净时间</small>
              </div>

              <div className="formula-def-item">
                <span className="def-tag">带权周转时间 (Weighted Turnaround)</span>
                <code>带权周转时间 $W'_i$ = 周转时间 $T_i$ ÷ 实际运行时间 $B_i$</code>
                <small>反映作业等待相对耗时比率（越接近 1 越理想）</small>
              </div>
            </div>

            {/* 动态带入公式演算栏 */}
            <div className="formula-step-derivations">
              <div className="derivation-row">
                <div className="derivation-label">
                  <strong>平均等待时间 (Avg Waiting) 代入展开：</strong>
                  <span>{'公式：Avg W = ∑(各作业等待时间) ÷ 进程数 = (W1 + W2 + W3 + W4) ÷ 4'}</span>
                </div>
                <div className="derivation-calc-box">
                  <code>{result.waitFormula}</code>
                </div>
              </div>

              <div className="derivation-row">
                <div className="derivation-label">
                  <strong>平均周转时间 (Avg Turnaround) 代入展开：</strong>
                  <span>{'公式：Avg T = ∑(各作业周转时间) ÷ 进程数 = (T1 + T2 + T3 + T4) ÷ 4'}</span>
                </div>
                <div className="derivation-calc-box">
                  <code>{result.turnaroundFormula}</code>
                </div>
              </div>
            </div>
          </div>

          <div className="algorithm-note enhanced-note">
            <strong>{algorithm === 'fcfs' ? '先来先服务 (FCFS)' : algorithm === 'sjf' ? '短作业优先 (SJF)' : '时间片轮转 (RR)'}</strong>
            <p>
              {algorithm === 'fcfs'
                ? '按到达时刻排序一直运行至完成，无抢占。简单易实现，但长作业在前面会导致后续短任务等待时间激增（护航效应）。'
                : algorithm === 'sjf'
                ? '在已到达的任务中挑选 Burst 最小的执行。能拉低平均等待时间，但若短任务源源不断到来，长任务可能面临无限期饥饿。'
                : '按时间片 Q 轮流分派 CPU，保证各进程都有机会前进。时间片过大退化为 FCFS，时间片过小导致上下文切换频繁消耗算力。'}
            </p>
          </div>
        </section>
      </div>
      </>
    )}

      {activeTab === 'lifecycle' && (
        <LearningCycle
          experimentId="scheduling-lifecycle"
          prediction={{
            question: '在五状态模型中，处于阻塞态（Blocked）的进程能够直接被调度转入执行态（Running）吗？',
            options: ['可以，只要 CPU 空闲即可', '绝对不能，必须先被唤醒转入就绪态', '由当前进程优先级决定'],
            answer: '绝对不能，必须先被唤醒转入就绪态',
            explanation: '阻塞态进程尚未获得所需的外设数据或资源，即便 CPU 空闲它也无法执行；必须等待事件发生被唤醒进入就绪队列，再由调度器分派 CPU。'
          }}
          operation={{
            title: '演练一次完整的进程生命周期',
            instruction: '点击“＋ 创建新进程”，观察它进入创建态并提交至就绪态；点击“➔ 调度分派”进入执行态；点击“⏳ 发起 I/O 阻塞”将其挂起；再点击“⚡ I/O 完成唤醒”将其带回就绪队列，最后调度并“✓ 进程退出终止”。'
          }}
          observation="进程在操作系统中的生命周期完全受控于五状态机，PCB 保存着它的程序计数器 PC、通用寄存器上下文与优先级；调度器只在就绪态与执行态之间做分派。"
          summaryPrompt="为什么操作系统要区分就绪态和阻塞态？如果合并成一个‘等待态’会给调度器带来什么麻烦？"
        />
      )}

      {activeTab === 'scheduling' && (
        <LearningCycle
          experimentId="scheduling"
          prediction={{
            question: '所有进程同时到达时，哪种算法通常能降低平均等待时间？',
            options: ['FCFS 先来先服务', 'SJF 短作业优先', '随机选择'],
            answer: 'SJF 短作业优先',
            explanation: ' 让短任务先完成，可以减少更多任务的累计等待。',
          }}
          operation={{ title: '比较三种调度策略与到达时序', instruction: '切换为“错峰动态到达”，调整到达与运行时间，观察数据表各项指标和公式代入演算的变化。' }}
          observation={`${algorithm.toUpperCase()} 当前平均等待时间为 ${result.averageWait.toFixed(2)}，发生 ${result.contextSwitches} 次上下文切换。`}
          summaryPrompt="平均等待时间和调度公平性之间存在什么取舍？"
        />
      )}
    </>
  )
}

function algorithmHelp(algorithm) {
  if (algorithm === 'fcfs') return '按队列顺序一直运行到完成，几乎不考虑任务长短。'
  if (algorithm === 'sjf') return '优先执行运行时间最短的任务，通常能降低平均等待时间。'
  return '所有进程轮流获得固定时间片，强调及时响应与公平。'
}
