import React, { useState, useMemo } from 'react'
import { useLearningProfile } from './LearningProfileContext'
import { canonicalCourse, canonicalLab, examKey, questionPreset, EXAM_QUESTIONS } from '../lib/examRegistry'
import { experiments } from '../lib/experimentRegistry'

function readSaved(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback }
  catch { return fallback }
}

function collectMistakes(records, flags) {
  const latest = new Map()
  if (!Array.isArray(records)) return []
  for (const rec of records) {
    if (!Array.isArray(rec?.questions)) continue
    for (const q of rec.questions) {
      if (!q?.id || q.isCorrect || latest.has(q.id) || !Array.isArray(q.options)) continue
      const current = EXAM_QUESTIONS.find(entry => entry.id === q.id)
      if (!current || current.pending || current.answer !== q.answer) continue
      const labId = current ? current.experimentId : canonicalLab(q.experimentId || q.labId)
      const lab = experiments.find(entry => entry.id === labId)
      const state = flags[q.id]
      latest.set(q.id, {
        id: q.id, recordId: rec.id,
        subject: current?.courseName || q.courseName || '课程练习',
        courseId: current?.courseId || canonicalCourse(q.courseId),
        year: current?.source || q.source || '历史练习',
        title: q.question || q.title || '历史题目',
        options: q.options, userAnswer: q.userAnswer, correctAnswer: q.answer,
        analysis: current?.explanation || q.explanation || q.analysis || '暂未提供解析',
        labId: lab?.id, labTitle: lab?.title,
        isMastered: state?.recordId === rec.id && !!state?.isMastered,
        isStarred: !!state?.isStarred
      })
    }
  }
  return [...latest.values()]
}

export default function MistakeNotebook({ onOpenExperiment }) {
  const [subjectFilter, setSubjectFilter] = useState('all') // 'all' | 'arch' | 'os' | 'net' | 'ds'
  const [tabFilter, setTabFilter] = useState('all') // 'all' | 'unmastered' | 'starred'
  const [searchWord, setSearchWord] = useState('')

  // 本地持久化错题状态（标记已掌握/收藏）
  const { user } = useLearningProfile()
  const key = examKey(user.id)
  const flagsKey = key + ':review'
  const [flags, setFlags] = useState(() => readSaved(flagsKey, {}))
  const [error, setError] = useState('')
  const items = useMemo(() => collectMistakes(readSaved(key, []), flags), [key, flags])
  function toggle(id, field) {
    const item = items.find(entry => entry.id === id)
    const next = { ...flags, [id]: {
      recordId: item.recordId, isMastered: item.isMastered, isStarred: item.isStarred,
      [field]: !item[field]
    }}
    setFlags(next)
    try { localStorage.setItem(flagsKey, JSON.stringify(next)); setError('') }
    catch { setError('浏览器无法保存，本次修改仅在当前页面有效。') }
  }
  const toggleMaster = id => toggle(id, 'isMastered')
  const toggleStar = id => toggle(id, 'isStarred')

  // 过滤错题列表
  const filteredList = useMemo(() => {
    return items.filter(it => {
      if (subjectFilter !== 'all' && it.courseId !== subjectFilter) return false
      if (tabFilter === 'unmastered' && it.isMastered) return false
      if (tabFilter === 'starred' && !it.isStarred) return false
      if (searchWord.trim()) {
        const query = searchWord.toLowerCase()
        return it.title.toLowerCase().includes(query) || it.analysis.toLowerCase().includes(query)
      }
      return true
    })
  }, [items, subjectFilter, tabFilter, searchWord])

  const stats = useMemo(() => {
    const total = items.length
    const mastered = items.filter(i => i.isMastered).length
    const starred = items.filter(i => i.isStarred).length
    return {
      total,
      unmastered: total - mastered,
      mastered,
      starred
    }
  }, [items])

  return (
    <div className="mistake-notebook-page">
      {/* 顶部标头 */}
      <header className="mistake-header">
        <div>
          <div className="mistake-badge-pill">408 ADAPTIVE MISTAKE REPOSITORY</div>
          <h1>靶向错题本 · 实验联动消错</h1>
          <p className="mistake-subtitle">
            最近 30 次测评中每题保留最近一次错误。再次答错后会自动回到待复盘。{error}
          </p>
        </div>

        {/* 错题统计数据简报 */}
        <div className="mistake-stats-bar">
          <div className="stat-cell">
            <span>待攻克错题</span>
            <strong className="warn">{stats.unmastered}</strong>
          </div>
          <div className="stat-sep" />
          <div className="stat-cell">
            <span>已完全掌握</span>
            <strong className="success">{stats.mastered}</strong>
          </div>
          <div className="stat-sep" />
          <div className="stat-cell">
            <span>重点收藏</span>
            <strong className="star">{stats.starred}</strong>
          </div>
        </div>
      </header>

      {/* 控制栏：科目筛选 + 状态 Tab + 搜索 */}
      <div className="mistake-controls-bar">
        {/* 学科筛选 */}
        <div className="subject-filter-group">
          {[
            { key: 'all', label: '全部学科' },
            { key: 'computer-organization', label: '计算机组成原理' },
            { key: 'operating-systems', label: '操作系统' },
            { key: 'networks', label: '计算机网络' },
            { key: 'data-structures', label: '数据结构与算法' },
            { key: 'databases', label: '数据库系统' },
            { key: 'ai', label: '人工智能' }
          ].map(sub => (
            <button
              key={sub.key}
              type="button"
              className={`filter-btn ${subjectFilter === sub.key ? 'active' : ''}`}
              onClick={() => setSubjectFilter(sub.key)}
            >
              {sub.label}
            </button>
          ))}
        </div>

        {/* 状态与搜索 */}
        <div className="right-tools-group">
          <div className="status-tab-group">
            <button
              type="button"
              className={tabFilter === 'all' ? 'active' : ''}
              onClick={() => setTabFilter('all')}
            >
              全部 ({stats.total})
            </button>
            <button
              type="button"
              className={tabFilter === 'unmastered' ? 'active' : ''}
              onClick={() => setTabFilter('unmastered')}
            >
              待消灭 ({stats.unmastered})
            </button>
            <button
              type="button"
              className={tabFilter === 'starred' ? 'active' : ''}
              onClick={() => setTabFilter('starred')}
            >
              ⭐ 收藏 ({stats.starred})
            </button>
          </div>

          <div className="search-input-wrap">
            <input
              type="text"
              value={searchWord}
              onChange={(e) => setSearchWord(e.target.value)}
              placeholder="搜索错题关键词或考点..."
            />
          </div>
        </div>
      </div>

      {/* 错题卡片列表 */}
      <div className="mistake-cards-list">
        {filteredList.length > 0 ? (
          filteredList.map((item, idx) => (
            <div key={item.id} className={`mistake-card ${item.isMastered ? 'mastered' : ''}`}>
              <div className="mistake-card-top">
                <div className="tags-row">
                  <span className="exam-year-tag">{item.year}</span>
                  <span className="subject-tag">{item.subject}</span>
                  {item.isMastered && <span className="mastered-badge">✓ 已攻克</span>}
                </div>
                <div className="card-actions">
                  <button
                    type="button"
                    className={`star-btn ${item.isStarred ? 'starred' : ''}`}
                    onClick={() => toggleStar(item.id)}
                    title={item.isStarred ? '取消收藏' : '加入收藏'}
                  >
                    {item.isStarred ? '★ 重点考点' : '☆ 收藏'}
                  </button>
                  <button
                    type="button"
                    className={`master-btn ${item.isMastered ? 'mastered' : ''}`}
                    onClick={() => toggleMaster(item.id)}
                  >
                    {item.isMastered ? '设为待复盘' : '标为已攻克'}
                  </button>
                </div>
              </div>

              {/* 题干 */}
              <h3 className="mistake-question-title">
                <span className="idx-num">{idx + 1}.</span> {item.userAnswer == null && '【未作答】'}{item.title}
              </h3>

              {/* 选项比对 */}
              <div className="options-comparison-grid">
                {item.options.map((opt, oIdx) => {
                  const isUserPick = item.userAnswer === oIdx
                  const isRight = item.correctAnswer === oIdx
                  let statusClass = ''
                  if (isRight) statusClass = 'correct-opt'
                  else if (isUserPick) statusClass = 'wrong-opt'

                  return (
                    <div key={oIdx} className={`option-compare-item ${statusClass}`}>
                      <span className="opt-letter">{String.fromCharCode(65 + oIdx)}.</span>
                      <span className="opt-text">{opt}</span>
                      {isRight && <span className="opt-badge right">正确答案</span>}
                      {isUserPick && !isRight && <span className="opt-badge wrong">当时错选</span>}
                    </div>
                  )
                })}
              </div>

              {/* 深入解析 */}
              <div className="mistake-analysis-box">
                <div className="analysis-title">
                  <span className="analysis-badge">考点剖析</span>
                  <strong>考点深度剖析与防坑指南：</strong>
                </div>
                <p>{item.analysis}</p>
              </div>

              {/* 核心亮点：直达微观仿真实验推演 */}
              {item.labId && <div className="mistake-lab-dock">
                <div className="dock-left">
                  <span className="dock-lab-badge">微观仿真</span>
                  <div>
                    <strong>相关实验</strong>
                    <span>【{item.labTitle}】</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="jump-lab-btn"
                  onClick={() => onOpenExperiment(item.labId, item.id)}
                >
                  {questionPreset(item.id, item.labId) ? '带入题目参数验证 →' : '进入相关实验 →'}
                </button>
              </div>}
            </div>
          ))
        ) : (
          <div className="empty-mistake-state">
            <h3>暂无符合筛选条件的错题</h3>
            <p>在 408 测评中心完成模考后，系统会自动为您归档做错的考题与仿真实验映射！</p>
          </div>
        )}
      </div>
    </div>
  )
}
