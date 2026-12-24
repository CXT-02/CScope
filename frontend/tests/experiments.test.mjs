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
check('CpuPipeline', "buildSchedule('ideal',false).cycles",8)
check('InstructionCycle', 'buildProgram().at(-1).memory[7]',21)
check('NumberRepresentation', 'complementInfo(127,1).signedResult',-128)
check('GradientDescent', 'evaluate(updateParams(INITIAL,evaluate(INITIAL),0.01)).loss < evaluate(INITIAL).loss')
check('NeuralNetwork', "activate(-3,'relu')",0)
check('Convolution', 'maxPool([[1,2,3],[4,5,6],[7,8,9]])',[[5,6],[8,9]])
check('Attention', "strongestAttention({data:{tokens:['A','B'],weights:[[.9,.1],[.6,.4]]}},0,0).includes('B → A')")
check('Scheduling', "scheduleProcesses([{id:'P1',arrival:2,burst:4}],'fcfs',1).total",6)
check('MemoryPartition', "simulateAllocate('first',[{name:'X',size:1}]).at(-1).segments.some(s=>s.name==='X' && s.size===1)")
check('SlidingWindow', 'simulate(4,3).at(-1).acked.length',12)
check('TcpConnection', "buildSteps('open','none').at(-1).server",'ESTABLISHED')
check('DnsResolution', "buildDns(Object.keys(DOMAINS)[0],true).length < buildDns(Object.keys(DOMAINS)[0],false).length")
check('BPlusTree', 'buildSnapshots([1,2,3],3).at(-1).split')
check('Normalization', 'normalizedTables(3).length - normalizedTables(2).length',1)
check('SqlJoin', "['nested','hash','merge'].map(a=>buildTrace(a).flatMap(s=>s.output??[]).length)",[4,4,4])
check('Transaction', "['ru','rc'].map(i=>simulateScenario('dirty',i).some(s=>s.anomaly))",[true,false])
check('ProcessSync','ProducerConsumerLab()',[2,3,3])
check('StackQueue','StackQueueExperiment({})',['A','B'])
