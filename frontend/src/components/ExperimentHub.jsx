import React, { useMemo, useState } from 'react'
import { useLearningProfile } from './LearningProfileContext'
import { getPersonalRecommendations } from './LearningDashboard'
import { experiments } from '../lib/experimentRegistry'
import './ExperimentHub.css'

export default function ExperimentHub({
  courses,
  activeCourseId,
  onOpen,
  onSelectCourse,
  onOpenWorkshopSubject,
  onBack,
  onShowProfile,
  onLogin
}) {
  const { user, records } = useLearningProfile()
  const activeCourse = courses.find((course) => course.id === activeCourseId)
  if (activeCourse) {
    return (
      <CourseDetail
        course={activeCourse}
        onOpen={onOpen}
        onOpenWorkshopSubject={onOpenWorkshopSubject}
        onBack={onBack}
        records={records}
      />
    )
  }
  return (
    <CourseCatalog
      courses={courses}
      onOpen={onOpen}
      onSelectCourse={onSelectCourse}
      onOpenWorkshopSubject={onOpenWorkshopSubject}
      user={user}
      records={records}
      onShowProfile={onShowProfile}
      onLogin={onLogin}
    />
  )
}

function CourseCatalog({
  courses,
  onOpen,
  onSelectCourse,
  onOpenWorkshopSubject,
  user,
  records,
  onShowProfile,
  onLogin
}) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const matches = useMemo(() => {
    if (!normalizedQuery) return []
    return courses.flatMap((course) => course.points.map((point) => ({ course, point }))).filter(({ course, point }) => (
      [course.title, course.english, ...course.tags, point.title, point.description, ...point.keywords]
        .join(' ').toLocaleLowerCase().includes(normalizedQuery)
    ))
  }, [courses, normalizedQuery])

  function chooseResult(course, point) {
    if (point.available) onOpen(point.experimentId)
    else onSelectCourse(course.id)
  }

  return <main className="study-view">
    <header><h1>课程知识中心</h1><input type="search" placeholder="搜索课程或知识点" aria-label="搜索课程或知识点" value={query} onChange={e => setQuery(e.target.value)} /></header>
    {normalizedQuery ? <section className="study-box"><h2>相关知识点 · {matches.length}</h2>
      {matches.map(({course,point}) => <button className="study-line" key={course.id + point.title} onClick={() => chooseResult(course, point)}>
        <strong>{point.title}</strong><small>{course.title} →</small></button>)}
      {!matches.length && <p>换个关键词试试，例如 TCP 或排序。</p>}
    </section> : <>
      <div className="study-grid">{courses.map(course =>
        <button className="study-box study-tile" key={course.id} onClick={() => onSelectCourse(course.id)}>
          <span className="study-symbol">{course.icon}</span><strong>{course.title}</strong>
          <small>{course.points.length} 个知识点</small><i>→</i>
        </button>)}</div>
      <details><summary>我的学习推荐</summary>
        <PersonalLearning user={user} records={records} courses={courses} onOpen={onOpen} onShowProfile={onShowProfile} onLogin={onLogin} />
      </details>
    </>}
  </main>
}

function CourseDetail({ course, onOpen, onOpenWorkshopSubject, onBack, records }) {
  const readyCount = course.points.filter((point) => point.available).length
  return (
    <main className="course-detail" style={{ '--course-accent': course.accent }}>
      <section className="course-detail-hero">
        <div className="course-detail-nav-bar">
          <button className="course-back" type="button" onClick={onBack}>
            ← 全部课程
          </button>
          {onOpenWorkshopSubject && (
            <button
              className="course-go-workshop-top-btn"
              type="button"
              onClick={() => onOpenWorkshopSubject(course.id)}
            >
              查看本课实验 →
            </button>
          )}
        </div>
        <div className="course-detail-title">
          <span className="course-detail-icon">{course.icon}</span>
          <div>
            <span>{course.english}</span>
            <h1>{course.title} · 考点知识大纲</h1>
            <p>{course.description}</p>
          </div>
        </div>
        <div className="course-detail-stats">
          <span><strong>{course.points.length}</strong>知识考点</span>
          <span><strong>{readyCount}</strong>可进入底层微观仿真</span>
          <span><strong>{course.tags.length}</strong>核心考纲方向</span>
        </div>
      </section>
      <section className="knowledge-section">
        <div className="knowledge-heading">
          <div><span className="eyebrow">KNOWLEDGE POINTS</span><h2>选择知识点 · 进入底层时序仿真推演</h2></div>
          <p>点击知识点直接启动可交互的微观时钟实验，直观观察硬件时序与算法逻辑。</p>
        </div>
        <div className="knowledge-list">
          {course.points.map((point, index) => (
            <article className={`knowledge-card ${point.available ? 'available' : 'planned'} ${records.experiments?.[point.experimentId]?.completed ? 'learned' : ''}`} key={point.title}>
              <div className="knowledge-index">{String(index + 1).padStart(2, '0')}</div>
              <div className="knowledge-content">
                <div>
                  <span>{point.available ? '微观交互仿真' : '考点规划中'}</span>
                  <h3>{point.title}</h3>
                </div>
                <p>{point.description}</p>
                <div>{point.keywords.map((keyword) => <i key={keyword}>{keyword}</i>)}</div>
              </div>
              {point.available ? (
                <button type="button" onClick={() => onOpen(point.experimentId)}>
                  {records.experiments?.[point.experimentId]?.completed ? '再次推演' : records.experiments?.[point.experimentId]?.visits ? '继续推演' : '进入微观实验'} <span>→</span>
                </button>
              ) : (
                <button type="button" disabled>即将上线</button>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}

function PersonalLearning({ user, records, courses, onOpen, onShowProfile, onLogin }) {
  if (!user) {
    return (
      <section className="personal-entry guest">
        <div>
          <span className="eyebrow">PERSONALIZED LEARNING</span>
          <h2>登录后，让学习路径逐渐适合你</h2>
          <p>系统会根据实验访问次数、理解自测和学习总结，优先推荐需要继续完成或适合复习的知识点。</p>
        </div>
        <div className="personal-entry-steps">
          <span><b>01</b>记录学习次数</span>
          <span><b>02</b>识别未完成内容</span>
          <span><b>03</b>生成下一步推荐</span>
        </div>
        <button type="button" onClick={onLogin}>创建本地学习账户 →</button>
      </section>
    )
  }
  const recommendations = getPersonalRecommendations(records, experiments, courses)
  const entries = Object.values(records.experiments || {})
  const visits = entries.reduce((sum, item) => sum + (item.visits || 0), 0)
  const completed = entries.filter((item) => item.completed).length
  return (
    <section className="personal-entry signed">
      <div className="personal-entry-heading">
        <div>
          <span className="eyebrow">WELCOME BACK</span>
          <h2>{user.name}，继续上次的学习</h2>
          <p>已学习 <strong>{visits}</strong> 次，完成 <strong>{completed}</strong> 个实验学习循环。</p>
        </div>
        <button type="button" onClick={onShowProfile}>查看完整学习中心 →</button>
      </div>
      <div className="home-recommendations">
        {recommendations.map((item, index) => (
          <button type="button" key={item.id} onClick={() => onOpen(item.id)} style={{ '--recommend-accent': item.accent }}>
            <span>0{index + 1}</span>
            <i>{item.icon}</i>
            <div>
              <strong>{item.title}</strong>
              <small>{item.reason}</small>
            </div>
            <b>开始 →</b>
          </button>
        ))}
      </div>
    </section>
  )
}
