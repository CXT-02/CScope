import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceQuestions, subjectResults, examKey, cacheQuestion } from '../src/lib/examRegistry.js'
import { experiments } from '../src/lib/experimentRegistry.js'
import { generateLocalFallbackResponse as ask, saveChatSessions, loadChatSessions } from '../src/lib/aiTutorService.js'

test('graded exercises have valid choices and any linked lab is registered', () => {
  assert.equal(new Set(practiceQuestions.map(q => q.courseId)).size, 6)
  for (const q of practiceQuestions) {
    assert.ok(q.options[q.answer], q.id)
    if (q.experimentId) assert.ok(experiments.some(e => e.id === q.experimentId), q.id)
  }
  assert.equal(practiceQuestions.find(q => q.id === cacheQuestion).experimentId, 'cache-mapping')
})

test('latest answered attempt wins; blank answers and withdrawn questions do not count', () => {
  const q = practiceQuestions.find(q => q.id === cacheQuestion)
  const attempt = userAnswer => ({ questions: [{ ...q, userAnswer }] })
  const co = rows => subjectResults(rows).find(s => s.code === 'co')
  assert.equal(co([]).total, 0)
  const result = co([attempt(undefined), attempt(q.answer), attempt(0), {questions:[{...q, id:'removed', userAnswer:0}]}])
  assert.equal(result.total, 1)
  assert.equal(result.correct, 1)
  assert.equal(co([attempt(0), attempt(q.answer)]).correct, 0)
})

test('offline tutor follows intent and declines unknown topics', () => {
  for (const [query, id] of [
    ['卷积神经网络', 'convolution'], ['TCP 滑动窗口', 'sliding-window'],
    ['银行家算法', 'deadlock'], ['TCP 为什么需要三次握手', 'tcp-connection'],
    ['Cache 直接映射', 'cache-mapping'], ['二叉树前序遍历', 'tree-traversal']
  ]) assert.equal(ask(query).labJump?.id, id, query)
  assert.equal(ask('为什么要重复两次').labJump, null)
  assert.doesNotMatch(ask('为什么要重复两次').content, /TCP/)
})

test('account-specific exam and chat storage', () => {
  assert.notEqual(examKey('one'), examKey('two'))
  const rows = new Map()
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    setItem: (k,v) => rows.set(k,v), getItem: k => rows.get(k)
  }})
  try {
    saveChatSessions([{id:'first'}], 'one')
    saveChatSessions([{id:'second'}], 'two')
    assert.equal(loadChatSessions('one')[0].id, 'first')
    assert.equal(loadChatSessions('two')[0].id, 'second')
  } finally { delete globalThis.localStorage }
})
