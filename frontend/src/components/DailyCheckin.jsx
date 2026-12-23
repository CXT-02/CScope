import React, { useLayoutEffect, useState } from 'react'
import { examKey } from '../lib/examRegistry'
import { experiments, courses } from '../lib/experimentRegistry'
import { useLearningProfile, calculateStreak } from './LearningProfileContext'

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback }
  catch { return fallback }
}

function duration(ms) {
  if (ms > 0 && ms < 1000) return '不足 1 秒'
  return ms < 60000 ? Math.floor(ms / 1000) + ' 秒' : Math.floor(ms / 60000) + ' 分钟'
}

export default function DailyCheckin({ onOpenExperiment, onOpenExam }) {
  const { user, records } = useLearningProfile()
  const [view, setView] = useState('近七天')
  const [log, setLog] = useState({})
  useLayoutEffect(() => { setLog(load('cscope-hours:' + user.id, {})) }, [user.id])
  const [exams] = useState(() => load(examKey(user.id), []))
  const key = 'cscope_lab_practice_notes_v1:' + user.id
  const [notes, setNotes] = useState(() => load(key, []))
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const recent = Object.entries(records.experiments || {}).sort((a,b) =>
    Date.parse(b[1].lastVisitAt) - Date.parse(a[1].lastVisitAt))[0]?.[0]
  const [lab, setLab] = useState(recent || 'cpu-pipeline')
  const sum = values => values.reduce((total, n) => total + n, 0)
  const days = Object.entries(log).sort(([a], [b]) => b.localeCompare(a))
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - 6 + i)
    const entries = log[date.toLocaleDateString('en-CA')] || {}
    return { label: i === 6 ? '今天' : (date.getMonth()+1) + '/' + date.getDate(), ms: sum(Object.values(entries)) }
  })
  const peak = Math.max(1, ...week.map(d => d.ms))
  const totals = [
    ['今日实验',duration(week[6].ms)], ['连续学习',calculateStreak(records.studyDates) + ' 天'],
    ['累计实验',duration(sum(days.map(([,d]) => sum(Object.values(d)))))],
    ['近期测评',duration(sum(exams.map(r => r.timeUsedSec || 0))*1000)]
  ]
  function save(e) {
    e.preventDefault()
    if (!text.trim()) return
    const next = [{lab, content:text.trim(), time:Date.now()}, ...notes]
    try { localStorage.setItem(key, JSON.stringify(next)) }
    catch { setError('保存失败，请检查浏览器存储空间。'); return }
    setNotes(next)
    setText('')
    setError('')
  }
  return <div className="study-view">
    <header><h1>实机学时度量</h1><button className="study-go" onClick={() => onOpenExperiment(lab)}>{recent && lab === recent ? '继续上次实验' : experiments.find(e => e.id === lab)?.title} →</button></header>
    <div className="study-grid study-stats">{totals.map(([label,value]) =>
      <div className="study-box" key={label}><small>{label}</small><h2>{value}</h2></div>)}</div>
    <div className="study-options">{['近七天','学科分布','实验笔记','学习明细'].map(tab =>
      <button key={tab} aria-pressed={view === tab} onClick={() => setView(tab)}>{tab}</button>)}</div>
    <section className="study-box">
      {view === '近七天' && <>
        <h2>实验用时</h2>
        {week.some(day => day.ms) ? <div className="study-week">{week.map(day => <div key={day.label}>
          <small>{day.ms ? duration(day.ms) : '—'}</small>
          <div><i style={{height: day.ms / peak * 100 + '%'}} /></div>
          <small>{day.label}</small></div>)}</div>
         : <p className="study-empty">近七天暂无实验记录。进入实验后，用时会自动记录在这里。</p>}
        <small>仅统计实验页在前台显示的时间。近期测评取最近 30 次交卷记录。</small>
      </>}
      {view === '学科分布' && courses.map(course => {
        const labs = experiments.filter(e => e.courseId === course.id)
        return <div className="study-line" key={course.id}>{course.title}<strong>{duration(sum(days.map(([,d]) => sum(labs.map(e => d[e.id] || 0)))))}</strong></div>
      })}
      {view === '实验笔记' && <>
        <form onSubmit={save}>
          <select aria-label="选择实验" value={lab} onChange={e=>setLab(e.target.value)}>{experiments.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select>
          <textarea aria-label="实验笔记" rows={3} placeholder="记下观察结果或还没想通的问题" value={text} onChange={e=>setText(e.target.value)} />
          <button className="study-go" disabled={!text.trim()}>保存笔记</button>
          {error && <p role="alert">{error}</p>}
        </form>
        {notes.map(n => <div className="study-line" key={n.time}><div><small>{experiments.find(e=>e.id===n.lab)?.title} · {new Date(n.time).toLocaleString()}</small><p>{n.content}</p></div></div>)}
      </>}
      {view === '学习明细' && <>
        <h2>每日实验</h2>{!days.length && <p>进入实验后，这里会记录用时。</p>}
        {days.map(([date,entries]) => Object.entries(entries).map(([id,ms]) =>
          <button className="study-line" key={date+id} onClick={()=>onOpenExperiment(id)}><span>{date} · {experiments.find(e=>e.id===id)?.title}</span><strong>{duration(ms)} →</strong></button>))}
        <div className="study-line"><h2>近期测评</h2><button className="study-go" onClick={onOpenExam}>开始测评</button></div>
        {exams.map(r => <div key={r.id} className="study-line">{r.dateStr} · {r.courseScope}<strong>{duration(r.timeUsedSec*1000)}</strong></div>)}
      </>}
    </section>
  </div>
}
