import React, { useEffect, useState } from 'react'

// A frame belongs to one chapter. The outer player remains responsible for chapter changes.
export function Frames({ count, children, delay = 1150 }) {
  const [index, seek] = useState(0)
  const [running, play] = useState(() => typeof window !== 'undefined' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (!running || count < 2) return
    const timer = setTimeout(() => seek((index + 1) % count), index === count - 1 ? delay * 2 : delay)
    return () => clearTimeout(timer)
  }, [running, index, count, delay])
  function move(delta) {
    play(false)
    seek((index + count + delta) % count)
  }
  return <div className="frame-player">
    {children(index)}
    <div className="frame-tools">
      {count > 1 && <button type="button" onClick={() => move(-1)} aria-label="上一帧">←</button>}
      <button type="button" aria-pressed={running} onClick={() => play(!running)}>{running ? '暂停动画' : '播放动画'}</button>
      {count > 1 && <button type="button" onClick={() => move(1)} aria-label="下一帧">→</button>}
      {count > 1 && <span>{index + 1} / {count}</span>}
    </div>
  </div>
}

export function Scene({ title, value, note, children }) {
  return <div className="diagram-scene">
    <div className="diagram-shapes">{children}</div>
    <div className="story-caption-card">
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  </div>
}

export function Cells({ items, active, round = false, done = 0 }) {
  return <div className="diagram-cells">
    {items.map((text, i) => <b key={i} className={(round ? 'orb ' : '') +
      (i === active ? 'lit' : i < done ? 'filled' : '')}>{text}</b>)}
  </div>
}

// A directed exchange, with the moving marker on its own track below the label.
export function Exchange({ frames }) {
  return <Frames count={frames.length}>{i => {
    const [left, label, right, note, reverse = false] = frames[i]
    return <Scene title={reverse ? right+' → '+left : left+' → '+right} value={label} note={note}>
      <div className="exchange">
        <b>{left}</b><div key={i} className={reverse ? 'back' : ''}><i /></div><b>{right}</b>
      </div>
    </Scene>
  }}</Frames>
}
