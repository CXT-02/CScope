import React, { useEffect, useState } from 'react'

export default function DatabaseStory({ title, subtitle, steps, badge, renderVisual, durations }) {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      if (step === steps.length - 1) setPlaying(false)
      else setStep(step + 1)
    }, durations?.[step] ?? 9000)
    return () => clearTimeout(timer)
  }, [playing, step, steps.length, durations?.[step]])
  function select(index) {
    setPlaying(false)
    setStep(index)
  }
  const current = steps[step]
  return (
    <section className="transformer-story db-story">
      <header className="story-intro">
        <div>
          <span className="story-kicker">动画导学 · 约 4 分钟</span>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <div className="db-story-badge">{badge}</div>
      </header>
      <nav className="story-timeline" style={{ '--story-steps': steps.length }}>
        {steps.map((item, index) => (
          <button
            className={`${step === index ? 'active' : ''} ${index < step ? 'passed' : ''}`}
            key={item[0]}
            onClick={() => select(index)}
          >
            <i>{index < step ? '✓' : index + 1}</i>
            <span>{item[0]}</span>
          </button>
        ))}
      </nav>
      <div className="story-stage" key={step}>
        <div className="story-copy">
          <span>0{step + 1} · 数据库原理</span>
          <h3>{current[1]}</h3>
          <p>{current[2]}</p>
          <aside>
            <strong>这一点为什么重要？</strong>
            <p>{current[3]}</p>
          </aside>
        </div>
        <div className="story-visual">
          {renderVisual ? (
            renderVisual(step)
          ) : (
            <div className="db-story-visual">
              <span>DATA</span>
              <b>→</b>
              <i>{current[0]}</i>
              <b>→</b>
              <strong>{step === steps.length - 1 ? '理解规律' : '下一步'}</strong>
            </div>
          )}
        </div>
      </div>
      <footer className="story-controls">
        <button disabled={!step} onClick={() => select(step - 1)}>← 上一步</button>
        <button className="story-play" onClick={() => {
          if (!playing && step === steps.length - 1) setStep(0)
          setPlaying(!playing)
        }}>{playing ? '暂停讲解' : '▶ 自动播放'}</button>
        <button disabled={step === steps.length - 1} onClick={() => select(step + 1)}>下一步 →</button>
      </footer>
    </section>
  )
}
