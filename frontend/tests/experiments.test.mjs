import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { practiceQuestions, questionPreset } from '../src/lib/examRegistry.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transformSync } from 'esbuild'

// Compile the real local helpers without exporting test hooks in the UI.
function check(name, expression, expected = true) {
  test(name, () => {
    const file = new URL('../src/components/' + name + 'Experiment.jsx', import.meta.url)
    let src = readFileSync(file, 'utf8')
    // Exercise the closures on their initial render, before JSX rendering.
    if (name==='StackQueue') src=src.replace('return <><ExperimentHeader','remove(); return state[1]; return <><ExperimentHeader')
    if (name==='ProcessSync') src=src.replace('  // 消费者操作','  handleProduce(); return [state[4],state[5],state[0].filter(Boolean).length];')
    const {code} = transformSync(src + '\nexport const probe = () => (' + expression + ')', {loader:'jsx',format:'cjs'})
    const mod = {}
    const state = []
    const react = {createElement:()=>null, Fragment:null, useState(value){
      const i = state.push(value)-1
      return [value, next=>{state[i]=typeof next==='function'?next(state[i]):next}]
    }}
    Function('module','require','setTimeout','state',code)(mod, () => react, fn=>fn(),state)
    assert.deepEqual(mod.exports.probe(), expected)
  })
}

check('TreeTraversal', "Object.keys(MODES).map(m=>buildTraversal(PRESET_TREES.balanced,m).at(-1).visited.join(''))", ['ABDECFG','DBEAFCG','DEBFGCA','ABCDEFG'])
check('Deadlock', '[0,1].map(n=>runSafetyCheck([n],[{max:[2],allocation:[1]}]).isSafe)', [false,true])
check('Sorting', '[bubbleSteps,selectionSteps,insertionSteps,quickSteps].map(f=>f([4,1,1,3]).at(-1).array)', Array(4).fill([1,1,3,4]))
check('PageReplacement', "['fifo','lru','opt'].map(a=>simulate(DEFAULT,3,a).at(-1).faults)", [10,9,7])
check('Dijkstra', "buildSteps(['A','B','C'].map(id=>({id})),[['A','B',9],['A','C',2],['C','B',3]],'A').at(-1).distances.B",5)
check('IpSubnet', 'subnet([192,168,1,137],26).broadcast','192.168.1.191')
check('CacheMapping', "['direct','set'].map(m=>simulate([0,16,0,16],m).filter(s=>s.hit).length)",[0,2])
check('CacheMapping', `['direct','set','fully'].map(mode =>
  simulate([0,16,0], mode).map(s => cachePrediction(s).answer))`, [
  ['装入空行','替换已有块','替换已有块'],
  ['装入空行','装入空行','命中'],
  ['装入空行','装入空行','命中']
])
check('CpuPipeline', `[['ideal',false,1],['data',false,1],['data',true,2],['control',false,2]]
  .map(([scenario,forward,cycle]) => {
    const s = buildSchedule(scenario,forward)
    if (pipelinePrediction(s,s.cycles)) throw Error('end')
    return pipelinePrediction(s,cycle).answer
  })`, ['正常推进','数据停顿','数据停顿','分支冲刷'])
check('Deadlock', `(() => {
  const before = JSON.stringify(INITIAL_BANKER)
  const {available,processes} = INITIAL_BANKER
  const decisions = [['P1',[1,0,2]],['P1',[2,0,0]],['P0',[4,0,0]],['P0',[0,0,2]],['P1',[-1,0,0]],['P1',[0.5,0,0]]]
    .map(([id,vec]) => evaluateRequest(available,processes,id,vec))
  if (JSON.stringify(INITIAL_BANKER) !== before || decisions.slice(1).some(d => d.available)) throw Error('unsafe mutation')
  return [decisions[0].available,...decisions.map(d => d.answer || 'invalid')]
})()`, [[2,3,0],'可以分配','超出需求','资源不足','分配后不安全','invalid','invalid'])
check('CpuPipeline', "buildSchedule('ideal',false).cycles",8)
check('InstructionCycle', 'buildProgram().at(-1).memory[7]',21)
check('NumberRepresentation', 'complementInfo(127,1).signedResult',-128)
check('GradientDescent', 'evaluate(updateParams(INITIAL,evaluate(INITIAL),0.01)).loss < evaluate(INITIAL).loss')
check('NeuralNetwork', "activate(-3,'relu')",0)
check('Convolution', 'maxPool([[1,2,3],[4,5,6],[7,8,9]])',[[5,6],[8,9]])
check('Attention', "strongestAttention({data:{tokens:['A','B'],weights:[[.9,.1],[.6,.4]]}},0,0).includes('B → A')")
check('Scheduling', "scheduleProcesses([{id:'P1',arrival:2,burst:4}],'fcfs',1).total",6)
check('MemoryPartition', "simulateAllocate('first',[{name:'X',size:1}]).at(-1).segments.some(s=>s.name==='X' && s.size===1)")
check('TcpConnection', `['open','close'].flatMap(phase => [false,true].map(loss => {
  const steps = buildSteps(phase, loss)
  return steps.flatMap((step, index) => {
    const prediction = nextPrediction(steps, index)
    if (!prediction) return []
    if (prediction.choices.filter(c => c === prediction.answer).length !== 1) throw Error(prediction.prompt)
    return [prediction.answer]
  })
}))`, [
  ['SYN-SENT','501'], ['SYN-SENT','SYN + ACK 重传','501'],
  ['FIN-WAIT-1','201','701','CLOSED'], ['FIN-WAIT-1','201','FIN 重传','701','CLOSED']
])
check('SlidingWindow', 'simulate(4,3).at(-1).acked.length',12)
check('TcpConnection', "buildSteps('open','none').at(-1).server",'ESTABLISHED')
check('DnsResolution', "buildDns(Object.keys(DOMAINS)[0],true).length < buildDns(Object.keys(DOMAINS)[0],false).length")
check('BPlusTree', 'buildSnapshots([1,2,3],3).at(-1).split')
check('Normalization', 'normalizedTables(3).length - normalizedTables(2).length',1)
check('SqlJoin', "['nested','hash','merge'].map(a=>buildTrace(a).flatMap(s=>s.output??[]).length)",[4,4,4])
check('Transaction', "['ru','rc'].map(i=>simulateScenario('dirty',i).some(s=>s.anomaly))",[true,false])
check('ProcessSync','ProducerConsumerLab()',[2,3,3])
check('StackQueue','StackQueueExperiment({})',['A','B'])

const storyFrames = {}
const frameSource = readFileSync(new URL('../src/components/StoryFrames.jsx',import.meta.url),'utf8')
Function('module','require',transformSync(frameSource,{loader:'jsx',format:'cjs'}).code)(storyFrames,()=>React)

const labs = {
  'cache-mapping': 'CacheMapping', 'tree-traversal': 'TreeTraversal',
  'ip-subnet': 'IpSubnet', 'number-representation': 'NumberRepresentation',
  scheduling: 'Scheduling', 'page-replacement': 'PageReplacement'
}

test('only matching, supported questions load in a lab', () => {
  assert.equal(questionPreset('q-page-01','scheduling'), null)
  assert.equal(questionPreset('q-page-03','page-replacement'), null)
  assert.equal(questionPreset(undefined,'cache-mapping'), null)
  assert.equal(practiceQuestions.filter(q => questionPreset(q.id,q.experimentId)).length,12)
})

for (const q of practiceQuestions) {
  const input = questionPreset(q.id, q.experimentId)
  if (!input) continue
  test('review opens with question values: ' + q.id, () => {
    const name = labs[q.experimentId]
    const url = new URL('../src/components/' + name + 'Experiment.jsx', import.meta.url)
    const src = readFileSync(url,'utf8')
    const {code} = transformSync(src, {loader:'jsx',format:'cjs'})
    const mod = {}
    const stub = () => null
    Function('module','require',code)(mod, id => id === 'react' ? React : id === './StoryFrames' ? storyFrames.exports :
      {__esModule:true, default:stub, ExperimentHeader:stub})
    const html = renderToStaticMarkup(React.createElement(mod.exports.default, {
      experiment:{id:q.experimentId}, input, review:'REVIEW_MARKER'
    }))
    assert.ok(html.includes('REVIEW_MARKER'))
    if (input.refs) assert.ok(html.includes(input.refs.join(', ')))
    if (input.prefix) assert.ok(html.includes('value="' + input.prefix + '"'))
    if (input.bursts) assert.ok(html.includes('value="sjf" selected'))
    if (input.level) assert.ok(html.includes('value="postorder" selected'))
    if (input.a) assert.ok(html.includes('10100000') || html.includes('value="100"'))
    if (input.float) assert.ok(html.includes('value="-5"'))
    if (name==='CacheMapping') assert.ok(html.includes('0, 16, 0, 16, 32, 16'))
  })
}
check('TreeTraversal', "buildTraversal(parseLevelOrderToTree('A,B,C,D,E,F'),'postorder').at(-1).visited.join('')",'DEBFCA')
check('PageReplacement', "simulate([2,3,2,1,5,2,4,5,3,2,5,2],3,'lru')[6].replaced",1)
check('PageReplacement', "simulate([1,2,3,4,1,2,5,1,2,3,4,5],3,'fifo').at(-1).faults",9)
check('Scheduling', "scheduleProcesses([6,8,2].map((burst,id)=>({id:'P'+id,burst,arrival:0})),'sjf',2).averageWait.toFixed(2)",'3.33')

check('Scheduling', "scheduleProcesses([{id:'P1',arrival:0,burst:6}],'rr',2).contextSwitches",0)
check('CacheMapping', "simulate([0,16,0,32,16],'set').map(t=>t.hit)",[false,false,true,false,false])
check('PageReplacement', "['fifo','lru','opt'].map(a=>simulate([1,2,3,1,4,2,1,5],3,a)[4].replaced)",[1,2,3])
check('TreeTraversal', "PRESET_TREES.balanced.nodes.every((a,i,ns)=>ns.slice(i+1).every(b=>Math.hypot(a.x-b.x,a.y-b.y)>62))")
