import libraryCover from '../covers/1507842217343-583bb7270b66.jpg'
import boardCover from '../covers/1518770660439-4636190af475.jpg'
import penCover from '../covers/1455390582262-044cdead277a.jpg'
import { practiceQuestions, examKey, recommendedReview, questionPreset, subjectResults } from '../lib/examRegistry'
import React, { useState, useMemo } from 'react'
import { useLearningProfile, calculateStreak } from './LearningProfileContext'
import { courses, experiments } from '../lib/experimentRegistry'

import { predictionQueue, priorityPrediction, recordPrediction } from '../lib/predictionReview'

function PredictionReview({ userId, openLab }) {
  const [items, setItems] = useState(() => predictionQueue(userId))
  const [result, setResult] = useState(null)
  const item = result?.item || priorityPrediction(items)
  if (!item) return null
  function answer(choice) {
    const saved = recordPrediction(userId, item.lab, item.context, item, choice)
    setResult({ item, choice, saved })
    if (saved) setItems(predictionQueue(userId))
  }
  return <section className="study-box" aria-label="实验预测复习">
    <small>实验预测复习 · {experiments.find(e => e.id === item.lab)?.title} · 待复习 {items.length} 项</small>
    <h3>{item.prompt}</h3>
    <p>{item.context}</p>
    {!result && <p>此前预测错误 {item.errors} 次，请再判断一次。</p>}
    <div role="status">{result && <>
      <strong>{result.choice === item.answer ? '答对了' : '你选了“' + result.choice + '”，正确结果是“' + item.answer + '”'}</strong>
      <p>上次选了“{item.choice}”。{item.reason}</p>
      {!result.saved && <p>未能更新本机复习记录。</p>}
    </>}</div>
    <div className="study-options">
      {!result ? item.choices.map(c => <button key={c} onClick={() => answer(c)}>{c}</button>)
        : <button onClick={() => setResult(null)}>{!items.length ? '完成复习' :
          result.choice === item.answer && result.saved ? '下一项' : '再试一次'}</button>}
      <button onClick={() => openLab(item.lab)}>打开相关实验</button>
    </div>
  </section>
}

export default function ConsoleDashboard({
  onRetry,
  onOpenCourses,
  onOpenWorkshop,
  onOpenExam,
  onOpenCheckin,
  onOpenGalaxy,
  onOpenMistakes,
  onOpenProfile,
  onOpenExperiment
}) {
  const { user, records } = useLearningProfile()
  const [activeDomain, setActiveDomain] = useState('co') // 'co' | 'os' | 'net' | 'ds'

  // 读取 408 模考记录
  const examRecords = useMemo(() => {
    try {
      const saved = localStorage.getItem(examKey(user.id))
      const history = JSON.parse(saved)
      return Array.isArray(history) ? history : []
    } catch {
      return []
    }
  }, [user.id])

  const examStats = { count: examRecords.length, latestScore: examRecords[0]?.score }
  const expStats = {
    visitedExpCount: Object.keys(records?.experiments || {}).length,
    streak: calculateStreak(records?.studyDates || [])
  }
  const recent = useMemo(() => {
    const visits = records?.experiments || {}
    return experiments.filter(e => visits[e.id]?.lastVisitAt)
      .sort((a, b) => Date.parse(visits[b.id].lastVisitAt) - Date.parse(visits[a.id].lastVisitAt))[0]
  }, [records])
  const lastActiveExperiment = recent || experiments.find(e => e.id === 'cpu-pipeline')
  const subjects = useMemo(() => subjectResults(examRecords), [examRecords])
  const review = useMemo(() => {
    let flags
    try { flags = JSON.parse(localStorage.getItem(examKey(user.id) + ':review')) }
    catch { flags = {} }
    return recommendedReview(examRecords, flags, subjects)
  }, [examRecords, subjects, user.id])
  const q = review?.question
  const subject = subjects.find(s => s.id === q?.courseId)
  const weakest = subjects.filter(s => s.total && s.correct < s.total)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)[0]

  const [panel, setPanel] = useState('学习概览')
  const domain = subjects.find(s => s.code === activeDomain)
  return <div className="study-view">
    <header><h1>控制台总览</h1>
      <div className="study-options">{['学习概览','测评记录','408 专题'].map(p =>
        <button key={p} aria-pressed={panel === p} onClick={() => setPanel(p)}>{p}</button>)}</div>
    </header>
    {panel === '学习概览' && <>
      <PredictionReview key={user.id} userId={user.id} openLab={onOpenExperiment} />
      {q && <section className="study-box study-spot">
        <div><small>优先复习 · {q.courseName} · 近期答错 {review.wrongCount} 次
          {subject?.total > 0 && ` · 本科目答对 ${subject.correct}/${subject.total} 题`}
          {review.isStarred && ' · 已收藏'}</small>
          <details><summary style={{cursor: 'pointer'}}>{q.topic || '查看题目'}</summary>{q.question}</details>
        </div>
        <div className="study-options">
          {experiments.some(e => e.id === q.experimentId) &&
            <button onClick={() => onOpenExperiment(q.experimentId, q.id)}>
              {questionPreset(q.id, q.experimentId) ? '带入题目验证' : '相关实验'}
            </button>}
          <button onClick={() => onRetry(q.id)}>重新作答</button>
        </div>
      </section>}
      <section className="study-box study-spot">
        <div><small>{recent ? '继续上次的实验' : '推荐入门实验'}</small>
          <h2>{lastActiveExperiment.title}</h2>
          <p>{lastActiveExperiment.description}</p></div>
        <button className="study-go" onClick={() => onOpenExperiment(lastActiveExperiment.id)}>{recent ? '继续学习' : '开始实验'} →</button>
      </section>
      <div className="study-grid">
        {[[libraryCover, onOpenCourses,'课程知识中心',courses.length + ' 门课程'],[boardCover, onOpenWorkshop,'微观仿真工坊','已探索 ' + expStats.visitedExpCount + ' / ' + experiments.length + ' 个实验'],[penCover, onOpenExam,'专项测评',examStats.count ? '最近一次 ' + examStats.latestScore + ' 分' : practiceQuestions.length + ' 道练习']].map(([cover,open,title,info]) =>
          <button key={title} className="study-box study-tile study-entry" onClick={open}>
            <img src={cover} alt="" decoding="async" />
            <strong>{title}</strong><small>{info}</small><i>→</i></button>)}
      </div>
      <div className="study-options">
        <button onClick={onOpenCheckin}>学习记录 · 连续 {expStats.streak} 天</button>
        <button onClick={onOpenMistakes}>错题本</button>
        <button onClick={onOpenGalaxy}>3D 思维知识星图</button>
      </div>
    </>}
    {panel === '测评记录' && <div className="study-grid study-pair">
      <section className="study-box"><h2>最近测评</h2>
        {examRecords.length === 0 && <p>完成首次练习后可查看成绩。</p>}
        {examRecords.slice(0,4).map(r => <div key={r.id} className="study-line"><div>{r.courseScope}<small>{r.dateStr}</small></div><strong>{r.score} 分</strong></div>)}
        <div className="study-options"><button onClick={onOpenExam}>进入测评</button><button onClick={onOpenMistakes}>复盘错题</button></div>
      </section>
      <section className="study-box"><h2>四科正确率</h2><small>每题取最近一次作答</small>
        {subjects.map(s => <div className="study-line" key={s.id}><span>{s.name}</span><strong>{s.total ? Math.round(s.correct*100/s.total)+'%' : '尚未作答'}</strong></div>)}
        {weakest && <p>建议先复习{weakest.name}，还有 {weakest.total - weakest.correct} 道错题。</p>}
      </section>
    </div>}
    {panel === '408 专题' && <>
      <div className="study-options">{subjects.map(s => <button key={s.id} aria-pressed={activeDomain === s.code} onClick={() => setActiveDomain(s.code)}>{s.name}</button>)}</div>
      <div className="study-grid study-pair">{experiments.filter(e => e.courseId === domain.id).map(e =>
        <button key={e.id} className="study-box study-tile" onClick={() => onOpenExperiment(e.id)}><strong>{e.title}</strong><small>{e.concepts.join(' · ')}</small><i>→</i></button>)}</div>
      <div className="study-options"><button onClick={onOpenExam}>选择专项测评 →</button></div>
    </>}
  </div>
}
