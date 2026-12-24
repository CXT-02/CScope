import test from 'node:test'
import { recordPrediction, predictionQueue, priorityPrediction } from '../src/lib/predictionReview.js'
import { resolveTutorQuery } from '../src/lib/aiTutorService.js'
import assert from 'node:assert/strict'
import { practiceQuestions, subjectResults, examKey, cacheQuestion } from '../src/lib/examRegistry.js'
import { experiments } from '../src/lib/experimentRegistry.js'
import { generateLocalFallbackResponse as ask, saveChatSessions, loadChatSessions } from '../src/lib/aiTutorService.js'

test('预测复习隔离账号和测评，复错优先，答对移除', () => {
  const store = new Map([[examKey('a'), 'unchanged']])
  const storage = {getItem: k => store.get(k), setItem: (k,v) => store.set(k,v)}
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:storage})
  try {
    const task = {prompt:'预测', choices:['A','B'], answer:'A', reason:'验证'}
    const add = (lab, context, choice = 'B') => recordPrediction('a', lab, context, task, choice)
    for (const lab of ['deadlock','cpu-pipeline','tcp-connection','cache-mapping']) assert.ok(add(lab,'1'))
    add('deadlock','1')
    add('deadlock','2')
    assert.deepEqual(predictionQueue('b'), [])
    assert.equal(predictionQueue('a').length, 5)
    assert.equal(priorityPrediction(predictionQueue('a')).errors, 2)
    add('deadlock','1','A')
    assert.equal(priorityPrediction(predictionQueue('a')).context, '2')
    assert.equal(predictionQueue('a').length, 4)
    for (let i=0; i<45; i++) add('cpu-pipeline', String(i))
    assert.equal(predictionQueue('a').length, 40)
    assert.equal(store.get(examKey('a')), 'unchanged')
    storage.setItem = () => { throw Error('quota') }
    assert.equal(add('deadlock','1'), false)
  } finally { delete globalThis.localStorage }
})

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

test('explicit corrections change both the suggested lab and offline explanation', () => {
  const tree = ask('不是银行家算法，我想看二叉树遍历')
  assert.equal(tree.labJump?.id, 'tree-traversal')
  assert.doesNotMatch(tree.content, /银行家算法/)
  assert.equal(ask('我问的不是二叉树而是银行家算法').labJump?.id, 'deadlock')
  assert.equal(ask('请不要再推荐银行家算法').labJump, null)
  assert.equal(ask('讲二叉树，别讲银行家算法').labJump?.id, 'tree-traversal')
  assert.equal(ask('为什么不是银行家算法？').labJump?.id, 'deadlock')
  assert.equal(ask('不是银行家算法吗？').labJump?.id, 'deadlock')
  assert.equal(ask('不是所有死锁都能避免吗').labJump?.id, 'deadlock')
  assert.equal(ask('TCP 握手是不是三次？').labJump?.id, 'tcp-connection')
})

test('two-message TCP follow-up respects topic changes and session boundaries', () => {
  const user = content => ({role: 'user', content})
  const history = [user('TCP 三次握手'), {role:'assistant', content:'二叉树'}]
  for (const q of ['为什么不能两次？', '那两次不行吗', '只用 2 次呢']) {
    const reply = ask(resolveTutorQuery([...history, user(q)]))
    assert.equal(reply.labJump.id, 'tcp-connection')
    assert.match(reply.content, /ack = 501/)
  }
  const follow = user('为什么不能两次')
  for (const prefix of [[], [user('四次挥手')], [...history, user('银行家算法')]]) {
    assert.equal(resolveTutorQuery([...prefix, follow]), follow.content)
  }
  assert.equal(ask(resolveTutorQuery([...history, user('二叉树遍历')])).labJump.id, 'tree-traversal')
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

test('practice revisions do not reuse historical grades or claim exam provenance', () => {
  const ids = new Set(practiceQuestions.map(q => q.id))
  assert.equal(ids.size, practiceQuestions.length)
  assert.equal(new Set(practiceQuestions.map(q => q.question)).size, ids.size)
  const revisions = practiceQuestions.filter(q => q.revisionOf)
  assert.equal(new Set(revisions.map(q => q.revisionOf)).size, 177)
  for (const q of revisions) {
    assert.ok(!ids.has(q.revisionOf))
    assert.equal(q.source, '考点改编练习')
    assert.equal(q.year, undefined)
  }
  const rr = practiceQuestions.find(q => q.id === 'q-2024-30')
  assert.equal(rr.options[rr.answer], '250ms')
  assert.equal(subjectResults([{questions:[{...rr, answer:0, userAnswer:0}]}])[1].total, 0)
})

import { reviewItems, recommendedReview, retryTarget, retryFeedback } from '../src/lib/examRegistry.js'

test('重测只比较同一版本的有效作答，保留重复错选反馈', () => {
  const q = practiceQuestions[0]
  const wrong = { ...q, userAnswer: (q.answer + 1) % q.options.length }
  const correct = { ...q, userAnswer: q.answer }
  const changed = { ...correct, options: [...q.options].reverse() }
  const records = (...questions) => questions.map(item => ({ questions: [item] }))
  assert.equal(retryTarget(wrong), q)
  assert.equal(retryTarget(changed), null)
  assert.equal(retryTarget({ ...q, question: '新题' }), null)
  assert.equal(retryTarget({ ...q, id: 'removed' }), null)
  assert.match(retryFeedback(wrong, records(q, changed, wrong)), /同一个错误选项/)
  assert.match(retryFeedback(correct, records(wrong)), /上次选 .*答对了/)
  assert.doesNotMatch(retryFeedback(correct, records(changed)), /上次/)
  assert.equal(retryFeedback(q, records(wrong)), '本次未作答')
})

test('错题重测保留原错选，跳过空答，复错重新推荐', () => {
  const [q, other] = practiceQuestions
  const wrong = (q.answer + 1) % 4
  const record = (id, question, userAnswer) => ({ id, questions: [{ ...question, userAnswer }] })
  const history = [record(1, q, wrong)]
  const flags = { [q.id]: { recordId: 1, isMastered: true, isStarred: true } }
  assert.equal(recommendedReview(history, flags), undefined)
  history.unshift(record(2, q, q.answer), record(3, q, undefined))
  assert.equal(recommendedReview(history, {}), undefined)
  assert.equal(reviewItems(history)[0].userAnswer, wrong)
  history.unshift(record(5, other, (other.answer + 1) % 4), record(4, q, wrong))
  const next = recommendedReview(history, flags)
  assert.equal(next.question.id, q.id)
  assert.equal(next.wrongCount, 2)
  assert.equal(next.isStarred, true)
  assert.deepEqual(reviewItems([record(6, q, undefined)]), [])
})
