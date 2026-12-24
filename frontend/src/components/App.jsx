import './StudyViews.css'
import { canonicalLab, practiceQuestions, questionPreset } from '../lib/examRegistry'
import React, { useEffect, useLayoutEffect, useState } from 'react'
import AccountDialog from './AccountDialog'
import ConsoleDashboard from './ConsoleDashboard'
import SidebarNav from './SidebarNav'
import LoginGate from './LoginGate'
import { useLearningProfile } from './LearningProfileContext'
import { courseForExperiment, courses, experiments } from '../lib/experimentRegistry'
import ThemePicker from './ThemePicker'
import { useTheme } from './ThemeContext'
import './app.css'
import './Theme.css'
import './StoryFrames.css'

const AttentionExperiment = React.lazy(() => import('./AttentionExperiment'))
const ConvolutionExperiment = React.lazy(() => import('./ConvolutionExperiment'))
const DijkstraExperiment = React.lazy(() => import('./DijkstraExperiment'))
const DeadlockExperiment = React.lazy(() => import('./DeadlockExperiment'))
const ProcessSyncExperiment = React.lazy(() => import('./ProcessSyncExperiment'))
const ExperimentHub = React.lazy(() => import('./ExperimentHub'))
const GradientDescentExperiment = React.lazy(() => import('./GradientDescentExperiment'))
const IpSubnetExperiment = React.lazy(() => import('./IpSubnetExperiment'))
const DnsResolutionExperiment = React.lazy(() => import('./DnsResolutionExperiment'))
const InstructionCycleExperiment = React.lazy(() => import('./InstructionCycleExperiment'))
const CpuPipelineExperiment = React.lazy(() => import('./CpuPipelineExperiment'))
const CacheMappingExperiment = React.lazy(() => import('./CacheMappingExperiment'))
const NumberRepresentationExperiment = React.lazy(() => import('./NumberRepresentationExperiment'))
const BPlusTreeExperiment = React.lazy(() => import('./BPlusTreeExperiment'))
const SqlJoinExperiment = React.lazy(() => import('./SqlJoinExperiment'))
const TransactionExperiment = React.lazy(() => import('./TransactionExperiment'))
const NormalizationExperiment = React.lazy(() => import('./NormalizationExperiment'))
const LearningDashboard = React.lazy(() => import('./LearningDashboard'))
const ExamArena = React.lazy(() => import('./ExamArena'))
const DailyCheckin = React.lazy(() => import('./DailyCheckin'))
const MistakeNotebook = React.lazy(() => import('./MistakeNotebook'))
const AiTutorAgent = React.lazy(() => import('./AiTutorAgent'))
const CheatSheetHub = React.lazy(() => import('./CheatSheetHub'))
const ExperimentWorkshop = React.lazy(() => import('./ExperimentWorkshop'))
const CommunityHub = React.lazy(() => import('./CommunityHub'))
const KnowledgeGalaxy3D = React.lazy(() => import('./KnowledgeGalaxy3D'))
const MemoryPartitionExperiment = React.lazy(() => import('./MemoryPartitionExperiment'))
const NeuralNetworkExperiment = React.lazy(() => import('./NeuralNetworkExperiment'))
const PageReplacementExperiment = React.lazy(() => import('./PageReplacementExperiment'))
const SchedulingExperiment = React.lazy(() => import('./SchedulingExperiment'))
const SortingExperiment = React.lazy(() => import('./SortingExperiment'))
const TreeTraversalExperiment = React.lazy(() => import('./TreeTraversalExperiment'))
const StackQueueExperiment = React.lazy(() => import('./StackQueueExperiment'))
const TcpConnectionExperiment = React.lazy(() => import('./TcpConnectionExperiment'))
const SlidingWindowExperiment = React.lazy(() => import('./SlidingWindowExperiment'))

class WorkspaceBoundary extends React.Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('Workspace render failed', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <section role="alert" style={{ padding: 24 }}>
        <p>当前页面无法显示。请检查本地服务，或从侧栏进入其他页面。</p>
        <button type="button" className="mini-reset-btn" onClick={() => window.location.reload()}>刷新重试</button>
      </section>
    )
  }
}

const experimentComponents = {
  attention: AttentionExperiment,
  convolution: ConvolutionExperiment,
  'neural-network': NeuralNetworkExperiment,
  'gradient-descent': GradientDescentExperiment,
  dijkstra: DijkstraExperiment,
  deadlock: DeadlockExperiment,
  sync: ProcessSyncExperiment,
  sorting: SortingExperiment,
  'tree-traversal': TreeTraversalExperiment,
  'page-replacement': PageReplacementExperiment,
  'stack-queue': StackQueueExperiment,
  'memory-partition': MemoryPartitionExperiment,
  'tcp-connection': TcpConnectionExperiment,
  'sliding-window': SlidingWindowExperiment,
  'ip-subnet': IpSubnetExperiment,
  'dns-resolution': DnsResolutionExperiment,
  'instruction-cycle': InstructionCycleExperiment,
  'cpu-pipeline': CpuPipelineExperiment,
  'cache-mapping': CacheMappingExperiment,
  'number-representation': NumberRepresentationExperiment,
  'bplus-tree': BPlusTreeExperiment,
  'sql-join': SqlJoinExperiment,
  transactions: TransactionExperiment,
  normalization: NormalizationExperiment,
  scheduling: SchedulingExperiment,
}

export default function App() {
  const { theme } = useTheme()
  const [route, setRoute] = useState(readRouteFromHash)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 900px)').matches)
  const [menuOpen, setMenuOpen] = useState(false)
  const compact = narrow && ['console', 'courses', 'course', 'workshop', 'checkin'].includes(route.kind)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)')
    const update = () => { setNarrow(mq.matches); setMenuOpen(false) }
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  useEffect(() => { setMenuOpen(false) }, [route])
  const collapsed = compact ? !menuOpen : sidebarCollapsed
  const { user, logout, recordVisit } = useLearningProfile()
  const activeExperiment = route.kind === 'lab' ? route.id : null
  const activeCourseId = route.kind === 'course' ? route.id : null
  const activeCourse = courses.find((item) => item.id === activeCourseId)
  const linked = practiceQuestions.find(q => q.id === route.from && q.experimentId === activeExperiment)
  const input = questionPreset(route.from, activeExperiment)
  const [revision, setRevision] = useState(0)
  const experiment = experiments.find((item) => item.id === activeExperiment)
  const Experiment = experimentComponents[activeExperiment]
  const experimentCourse = activeExperiment ? courseForExperiment(activeExperiment) : null

  useEffect(() => {
    const syncRoute = () => setRoute(readRouteFromHash())
    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])

  useEffect(() => {
    if (experiment) recordVisit(experiment.id, experiment.courseId)
  }, [experiment?.id, user?.id])

  useLayoutEffect(() => {
    if (!user || !experiment) return
    const key = 'cscope-hours:' + user.id
    let start = document.hidden ? null : Date.now()
    function flush() {
      const now = Date.now()
      if (start !== null && now > start && now - start < 60000) {
        try {
          const log = JSON.parse(localStorage.getItem(key) || '{}')
          const day = new Date(start).toLocaleDateString('en-CA')
          log[day] ||= {}
          log[day][experiment.id] = (log[day][experiment.id] || 0) + now - start
          localStorage.setItem(key, JSON.stringify(log))
        } catch { /* Storage may be unavailable in private mode. */ }
      }
      start = document.hidden ? null : now
    }
    const timer = setInterval(flush, 15000)
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [experiment?.id, user?.id])

  function navigate(nextHash) {
    if (window.location.hash === nextHash) setRoute(readRouteFromHash())
    else window.location.hash = nextHash
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goConsole = () => navigate('#/console')
  const openCourses = () => navigate('#/courses')
  const openExperiment = (id, question) => {
    const lab = canonicalLab(id)
    const preset = practiceQuestions.find(q => q.id === question && q.experimentId === lab)
    navigate('#/lab/' + lab + (preset ? '?from=' + encodeURIComponent(preset.id) : ''))
  }
  const openCourse = (courseId) => navigate(`#/course/${courseId}`)
  const openProfile = () => navigate('#/profile')
  const openAnalytics = () => navigate('#/analytics')
  const onRetry = id => navigate('#/exam?retry=' + encodeURIComponent(id))
  const openExam = () => navigate('#/exam')

  // 1. 若用户未登录，展示登录/建档迎宾门户（满足个性化学习服务门槛要求）
  if (!user) {
    return <LoginGate onLoginSuccess={() => navigate('#/console')} />
  }

  // 2. 登录后进入现代化控制台工作台（左侧常驻功能侧边栏 + 右侧主工作区）
  return (
    <div className={`cscope-workspace-layout ${collapsed ? 'sidebar-collapsed' : ''} ${compact ? 'study-narrow' : ''}`} data-theme={theme}>
      {/* 最左侧展示全部功能入口：切换其他功能无需返回首页 */}
      <SidebarNav
        activeKey={route.kind}
        collapsed={collapsed}
        onToggleCollapse={() => compact ? setMenuOpen(v => !v) : setSidebarCollapsed((v) => !v)}
        onSelectNav={(key) => {
          setMenuOpen(false)
          if (key === 'console') goConsole()
          else if (key === 'galaxy') navigate('#/galaxy')
          else if (key === 'checkin') navigate('#/checkin')
          else if (key === 'courses') openCourses()
          else if (key === 'workshop') navigate('#/workshop')
          else if (key === 'exam') openExam()
          else if (key === 'mistakes') navigate('#/mistakes')
          else if (key === 'cheatsheet') navigate('#/cheatsheet')
          else if (key === 'aitutor') navigate('#/aitutor')
          else if (key === 'profile') openProfile()
          else if (key === 'analytics') openAnalytics()
          else if (key === 'community') navigate('#/community')
        }}
        user={user}
        onLogout={() => {
          logout()
          navigate('')
        }}
      />

      {/* 右侧主工作区 */}
      <div className="cscope-workspace-main">
        {/* 顶部全局状态栏与面包屑 */}
        <header className="workspace-header">
          <div className="breadcrumb-nav">
            <button type="button" className="crumb-btn home" onClick={goConsole}>
              控制台
            </button>
            {route.kind !== 'console' && <span className="crumb-sep">/</span>}
            {route.kind === 'galaxy' && <span className="crumb-current">3D 思维知识星图 · 三维神经网络</span>}
            {route.kind === 'checkin' && <span className="crumb-current">实机学时度量 · 仿真与模考档案</span>}
            {(route.kind === 'courses' || route.kind === 'course') && (
              <>
                {route.kind === 'course' ? (
                  <>
                    <button type="button" className="crumb-btn" onClick={openCourses}>课程中心</button>
                    <span className="crumb-sep">/</span>
                    <span className="crumb-current">{activeCourse?.title || '专项课程'} · 大纲知识点</span>
                  </>
                ) : (
                  <span className="crumb-current">课程知识中心 · 专业课大纲</span>
                )}
              </>
            )}
            {route.kind === 'workshop' && <span className="crumb-current">微观交互仿真工坊</span>}
            {route.kind === 'exam' && <span className="crumb-current">408 专项测评</span>}
            {route.kind === 'mistakes' && <span className="crumb-current">靶向错题本与消错实验</span>}
            {route.kind === 'cheatsheet' && <span className="crumb-current">408 必考速查宝典与公式库</span>}
            {route.kind === 'aitutor' && <span className="crumb-current">AI 计算机私教</span>}
            {route.kind === 'profile' && <span className="crumb-current">个人中心与资料安全管理</span>}
            {route.kind === 'analytics' && <span className="crumb-current">学情数据画像与能力雷达</span>}
            {route.kind === 'community' && <span className="crumb-current">极客学术社区广场</span>}
            {route.kind === 'lab' && (
              <>
                <button type="button" className="crumb-btn" onClick={() => navigate('#/workshop')}>仿真工坊</button>
                <span className="crumb-sep">/</span>
                <button type="button" className="crumb-btn" onClick={() => openCourse(experimentCourse?.id)}>
                  {experimentCourse?.title || '计算机专业课'}
                </button>
                <span className="crumb-sep">/</span>
                <span className="crumb-current">{experiment?.title || '仿真实验'}</span>
              </>
            )}
          </div>

          <div className="header-right">
            {/* 主题自主切换选择器 */}
            <ThemePicker />

            <div
              className="header-user-badge"
              onClick={openProfile}
              style={{ cursor: 'pointer' }}
              title="点击查看/编辑个人资料与安全设置"
            >
              <span className="header-avatar">
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  user.name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="header-name">{user.name}</span>
              <span className="header-status-pill">{user.major ? `${user.major.slice(0, 4)}·在线` : '408研习中'}</span>
            </div>
            <button
              type="button"
              className="header-logout-btn"
              onClick={() => {
                logout()
                navigate('')
              }}
              title="退出当前登录"
            >
              退出登录
            </button>
          </div>
        </header>

        {/* 核心工作区内容渲染 */}
        <div className="workspace-body-container">
          <WorkspaceBoundary key={route.kind + ':' + (route.id || '')}>
          <React.Suspense fallback={<p role="status" style={{ padding: 24 }}>正在加载学习内容…</p>}>
          {route.kind === 'console' ? (
            /* 1. 控制台主页面 */
            <ConsoleDashboard onRetry={onRetry}
              onOpenCourses={openCourses}
              onOpenWorkshop={() => navigate('#/workshop')}
              onOpenExam={openExam}
              onOpenCheckin={() => navigate('#/checkin')}
              onOpenGalaxy={() => navigate('#/galaxy')}
              onOpenMistakes={() => navigate('#/mistakes')}
              onOpenProfile={openProfile}
              onOpenExperiment={openExperiment}
            />
          ) : route.kind === 'galaxy' ? (
            /* 2. 3D 思维知识星图 (空间三维神经网络与交互) */
            <KnowledgeGalaxy3D
              onOpenExperiment={openExperiment}
            />
          ) : route.kind === 'checkin' ? (
            /* 3. 实机学时度量档案 */
            <DailyCheckin onOpenExam={openExam}
              onOpenExperiment={openExperiment}
              onOpenCourses={openCourses}
            />
          ) : (route.kind === 'courses' || route.kind === 'course') ? (
            /* 4. 课程知识库视图 (总览大纲与单科知识点) */
            <ExperimentHub
              courses={courses}
              activeCourseId={activeCourseId}
              onOpen={openExperiment}
              onSelectCourse={openCourse}
              onOpenWorkshopSubject={(subjectId) => navigate(`#/workshop?subject=${subjectId}`)}
              onBack={openCourses}
              onShowProfile={openProfile}
              onLogin={() => {}}
            />
          ) : route.kind === 'workshop' ? (
            /* 5. 微观仿真工坊分类检索 (支持带学科参数直达) */
            <ExperimentWorkshop
              initialSubject={route.subject || 'all'}
              onOpenExperiment={openExperiment}
            />
          ) : route.kind === 'exam' ? (
            /* 6. 408 专项测评中心 */
            <ExamArena key={route.retry || 'exam'} retryId={route.retry}
              onOpenExperiment={openExperiment}
              onBackHome={goConsole}
            />
          ) : route.kind === 'mistakes' ? (
            /* 7. 靶向错题本与消错实验 */
            <MistakeNotebook onRetry={onRetry}
              onOpenExperiment={openExperiment}
            />
          ) : route.kind === 'cheatsheet' ? (
            /* 8. 408 速查宝典与计算器 */
            <CheatSheetHub
              onOpenExperiment={openExperiment}
            />
          ) : route.kind === 'aitutor' ? (
            /* 9. AI 计算机私教 */
            <AiTutorAgent
              onOpenExperiment={openExperiment}
            />
          ) : route.kind === 'profile' || route.kind === 'analytics' ? (
            /* 10 & 11. 个人中心与资料设置 / 学情数据能力画像（支持互相直接点击无缝即时切换） */
            <LearningDashboard
              key={route.kind}
              experiments={experiments}
              courses={courses}
              onOpen={openExperiment}
              onBack={goConsole}
              initialTab={route.kind === 'analytics' ? 'analytics' : 'profile'}
            />
          ) : route.kind === 'community' ? (
            /* 12. 极客学术社区广场 */
            <CommunityHub
              onOpenExperiment={openExperiment}
            />
          ) : Experiment && experiment ? (
            /* 13. 具体的微观仿真实验页面：左侧侧边栏依然固定存在，随时一键跳转其他模块 */
            <main className="experiment-page" key={activeExperiment + (route.from || '')}>
              {linked && <div className="study-view"><div className="study-options">
                <button onClick={() => onRetry(linked.id)}>重做这道题</button>
                {!input && <details><summary>查看原题 · 本实验使用默认参数</summary>{linked.question}</details>}
              </div></div>}
              <Experiment key={revision} experiment={experiment} input={input}
                review={input && <QuestionReview input={input} reset={() => setRevision(v => v + 1)} />} />
            </main>
          ) : route.kind === 'lab' ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', background: 'white', borderRadius: '16px', margin: '24px' }}>
              <h2>未找到该仿真实验</h2>
              <p style={{ color: '#64748b', margin: '12px 0 20px' }}>请求的实验模块不存在或配置正在更新中。</p>
              <button type="button" className="start-lab-btn" style={{ padding: '8px 20px', cursor: 'pointer' }} onClick={() => navigate('#/workshop')}>
                返回微观仿真工坊
              </button>
            </div>
          ) : (
            <ConsoleDashboard onRetry={onRetry}
              onOpenCourses={openCourses}
              onOpenWorkshop={() => navigate('#/workshop')}
              onOpenExam={openExam}
              onOpenCheckin={() => navigate('#/checkin')}
              onOpenGalaxy={() => navigate('#/galaxy')}
              onOpenMistakes={() => navigate('#/mistakes')}
              onOpenProfile={openProfile}
              onOpenExperiment={openExperiment}
            />
          )}
          </React.Suspense>
          </WorkspaceBoundary>
        </div>
      </div>
    </div>
  )
}

function readRouteFromHash() {
  if (window.location.hash === '#/galaxy') return { kind: 'galaxy', id: null }
  if (window.location.hash === '#/checkin') return { kind: 'checkin', id: null }
  if (window.location.hash.startsWith('#/workshop')) {
    const queryMatch = window.location.hash.match(/[?&]subject=([a-z-]+)/)
    return { kind: 'workshop', id: null, subject: queryMatch?.[1] || 'all' }
  }
  if (window.location.hash === '#/mistakes') return { kind: 'mistakes', id: null }
  if (window.location.hash === '#/cheatsheet') return { kind: 'cheatsheet', id: null }
  if (window.location.hash === '#/aitutor') return { kind: 'aitutor', id: null }
  if (window.location.hash === '#/community') return { kind: 'community', id: null }
  if (window.location.hash === '#/profile') return { kind: 'profile', id: null }
  if (window.location.hash === '#/analytics') return { kind: 'analytics', id: null }
  if (window.location.hash === '#/exam') return { kind: 'exam', id: null }
  if (window.location.hash === '#/courses') return { kind: 'courses', id: null }
  if (window.location.hash === '#/console') return { kind: 'console', id: null }
  const [path, search] = window.location.hash.split('?')
  if (path === '#/exam') return { kind: 'exam', retry: new URLSearchParams(search).get('retry') }
  const id = canonicalLab(path.match(/^#\/lab\/([a-z-]+)$/)?.[1])
  if (experiments.some(item => item.id === id)) {
    return { kind: 'lab', id, from: new URLSearchParams(search).get('from') }
  }
  const courseMatch = window.location.hash.match(/^#\/course\/([a-z-]+)$/)
  if (courses.some((item) => item.id === courseMatch?.[1])) return { kind: 'course', id: courseMatch[1] }
  return { kind: 'console', id: null }
}

function QuestionReview({ input, reset }) {
  const anchor = React.useRef(null)
  useLayoutEffect(() => {
    anchor.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])
  return (
    <section ref={anchor} className="explore-heading" style={{ scrollMarginTop: '6rem' }}>
      <span>习题验证</span>
      <p>{input.question}</p>
      <details>
        <summary style={{ cursor: 'pointer' }}>查看选项</summary>
        {input.options.map((option, i) => <p key={i}>{'ABCD'[i]}. {option}</p>)}
      </details>
      <p>{input.hint}</p>
      <button type="button" className="mini-reset-btn" style={{ fontSize: "inherit", color: "inherit", padding: "0.4em 0.8em" }} onClick={reset}>恢复题目参数</button>
    </section>
  )
}
