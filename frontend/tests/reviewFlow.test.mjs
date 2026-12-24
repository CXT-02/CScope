import test from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { create, act } from 'react-test-renderer'
import { readFileSync } from 'node:fs'
import { transformSync } from 'esbuild'
import * as review from '../src/lib/predictionReview.js'
import * as registry from '../src/lib/experimentRegistry.js'
import * as exams from '../src/lib/examRegistry.js'

// Keep the actual lab controls, feedback and dashboard. Isolate account and unrelated visual elements.
const empty = () => null
const dependencies = {
  react: React, '../lib/predictionReview': review, '../lib/experimentRegistry': registry,
  '../lib/examRegistry': exams, './LearningProfileContext': {
    useLearningProfile: () => ({ user: { id: 'test' }, records: {} }), calculateStreak: () => 0
  },
  './StoryFrames': new Proxy({}, { get: () => empty }),
  './AttentionExperiment': { ExperimentHeader: empty }, './LearningCycle': empty
}
function component(name) {
  const src = readFileSync(new URL('../src/components/' + name + '.jsx', import.meta.url), 'utf8')
  const mod = {}
  Function('module','require', transformSync(src, {loader:'jsx',format:'cjs'}).code)(mod, id => {
    if (id.endsWith('.jpg')) return id
    assert.ok(dependencies[id], id)
    return dependencies[id]
  })
  return mod.exports.default
}
dependencies['./StepPrediction'] = component('StepPrediction')
const Dashboard = component('ConsoleDashboard')
for (const [name, wrong, right] of [
  ['CacheMapping', '命中', '替换已有块'],
  ['CpuPipeline', '分支冲刷', '正常推进'],
  ['TcpConnection', 'ESTABLISHED', 'SYN-SENT'],
  ['Deadlock', '资源不足', '可以分配']
]) test(name + ' 预测答错 → 控制台复错 → 重答 → 重新挂载', () => {
  const values = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,v)
  } })
  let tree
  function mount(view) {
    act(() => { tree?.unmount(); tree = create(React.createElement(view, { experiment: {} })) })
  }
  function click(label) {
    const button = tree.root.findAllByType('button').find(b => b.children.join('').includes(label))
    assert.ok(button && !button.props.disabled, label)
    act(() => button.props.onClick())
  }
  try {
    mount(component(name + 'Experiment'))
    if (name === 'Deadlock') click('银行家算法 (')
    click(wrong)
    assert.equal(review.predictionQueue('test')[0]?.answer, right)
    mount(Dashboard)
    click(wrong)
    assert.equal(review.predictionQueue('test')[0].errors, 2)
    click('再试一次')
    click(right)
    assert.match(JSON.stringify(tree.toJSON()), /答对了/)
    click('完成复习')
    mount(Dashboard)
    assert.equal(tree.root.findAllByProps({'aria-label':'实验预测复习'}).length, 0)
    assert.deepEqual(review.predictionQueue('test'), [])
  } finally {
    act(() => tree?.unmount())
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  }
})
