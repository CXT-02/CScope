import React, { useState, useMemo, useEffect } from 'react'
import { experiments, courses } from '../lib/experimentRegistry'

export default function ExperimentWorkshop({ onOpenExperiment, initialSubject = 'all' }) {
  const [subjectFilter, setSubjectFilter] = useState(initialSubject)
  const [difficultyFilter, setDifficultyFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (initialSubject) {
      setSubjectFilter(initialSubject)
    }
  }, [initialSubject])

  const subjectTabs = useMemo(() => {
    const counts = { all: experiments.length }
    experiments.forEach((e) => {
      counts[e.courseId] = (counts[e.courseId] || 0) + 1
    })
    return [
      { key: 'all', label: `全部学科 (${counts.all || 25})` },
      { key: 'computer-organization', label: `计算机组成原理 (${counts['computer-organization'] || 0})` },
      { key: 'operating-systems', label: `操作系统 (${counts['operating-systems'] || 0})` },
      { key: 'networks', label: `计算机网络 (${counts['networks'] || 0})` },
      { key: 'data-structures', label: `数据结构与算法 (${counts['data-structures'] || 0})` },
      { key: 'databases', label: `数据库系统 (${counts['databases'] || 0})` },
      { key: 'ai', label: `人工智能 (${counts['ai'] || 0})` },
    ]
  }, [])

  const enrichedExperiments = useMemo(() => {
    return experiments.map((exp) => {
      const course = courses.find(c => c.id === exp.courseId)
      // 为每个实验赋予难度与考频评级
      let difficulty = '核心重难点'
      if (['sorting', 'stack-queue', 'ip-subnet'].includes(exp.id)) {
        difficulty = '基础入门'
      } else if (['cpu-pipeline', 'cache-mapping', 'deadlock', 'sync', 'page-replacement', 'tcp-connection', 'sliding-window'].includes(exp.id)) {
        difficulty = '综合应用'
      } else if (['attention', 'neural-network', 'gradient-descent', 'transactions'].includes(exp.id)) {
        difficulty = '前沿高阶'
      }

      return {
        ...exp,
        courseTitle: course ? course.title : '计算机专业课',
        difficulty,
      }
    })
  }, [])

  const filteredList = useMemo(() => {
    return enrichedExperiments.filter(item => {
      if (subjectFilter !== 'all' && item.courseId !== subjectFilter) return false
      if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) return false
      if (search.trim()) {
        const query = search.trim().toLowerCase()
        return (
          item.title.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query) ||
          item.courseTitle.toLowerCase().includes(query) ||
          (item.concepts && item.concepts.some(c => c.toLowerCase().includes(query)))
        )
      }
      return true
    })
  }, [enrichedExperiments, subjectFilter, difficultyFilter, search])

  return <div className="study-view">
    <header><h1>微观仿真工坊</h1>
      <input type="search" value={search} aria-label="搜索实验" onChange={e => setSearch(e.target.value)} placeholder="搜索实验或算法" />
    </header>
    <div className="study-options">
      {subjectTabs.map(tab => <button key={tab.key} aria-pressed={subjectFilter === tab.key} onClick={() => setSubjectFilter(tab.key)}>{tab.label.split(' (')[0]}</button>)}
      <select aria-label="实验难度" value={difficultyFilter} onChange={e => setDifficultyFilter(e.target.value)}>
        <option value="all">全部难度</option>
        {Array.from(new Set(enrichedExperiments.map(e => e.difficulty))).map(d => <option key={d}>{d}</option>)}
      </select>
    </div>
    <small role="status">共 {filteredList.length} 个实验</small>
    <div className="study-grid">{filteredList.map(e =>
      <button key={e.id} className="study-box study-tile" onClick={() => onOpenExperiment(e.id)}>
        <small>{e.courseTitle}</small><strong>{e.title}</strong><small>{e.concepts.slice(0,2).join(' · ')}</small><i>→</i>
      </button>)}</div>
    {!filteredList.length && <div className="study-options"><button onClick={() => {setSubjectFilter('all');setSearch('');setDifficultyFilter('all')}}>清除筛选</button></div>}
  </div>
}
