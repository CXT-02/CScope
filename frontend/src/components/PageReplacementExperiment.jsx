import { Frames, Scene, Cells } from './StoryFrames'
import React,{useEffect,useMemo,useState}from'react'
import{ExperimentHeader}from'./AttentionExperiment'
import LearningCycle from'./LearningCycle'

const DEFAULT=[7,0,1,2,0,3,0,4,2,3,0,3,2]
const ALGOS={fifo:{name:'FIFO',idea:'淘汰最早进入内存的页面'},lru:{name:'LRU',idea:'淘汰最长时间没有使用的页面'},opt:{name:'OPT',idea:'淘汰未来最晚再次使用的页面'}}
const STORY=[['内存','物理内存只能同时容纳有限页面','容量有限时，新页面进入就可能需要淘汰旧页面。'],['命中','页面已在内存中就是命中','命中无需从磁盘调页，访问代价低。'],['缺页','页面不在内存会触发缺页中断','系统必须装入页面；若没有空闲帧，还要选择牺牲者。'],['FIFO','FIFO 只记录页面进入的先后','实现简单，但最老页面不一定最不重要。'],['LRU','LRU 根据最近使用历史做决定','它利用时间局部性，认为刚使用过的页面近期可能再用。'],['OPT','OPT 查看未来，给出理论最优结果','真实系统无法准确预知未来，但 OPT 可作为比较基准。'],['比较','缺页次数越少，磁盘换入换出通常越少','同一引用串和帧数下比较，才能公平评价算法。']]

export default function PageReplacementExperiment({ experiment, input, review }){
 const[text,setText]=useState((input?.refs ?? DEFAULT).join(', ')),[refs,setRefs]=useState(input?.refs ?? DEFAULT),[frames,setFrames]=useState(3),[index,setIndex]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1)
 const runs=useMemo(()=>Object.keys(ALGOS).map((key)=>({key,steps:simulate(refs,frames,key)})),[refs,frames]);const states=runs.map((run)=>run.steps[Math.min(index,run.steps.length-1)])
 useEffect(()=>{setIndex(0);setPlaying(false)},[refs,frames]);useEffect(()=>{if(!playing)return;const t=setInterval(()=>setIndex((v)=>{if(v>=refs.length-1){setPlaying(false);return v}return v+1}),900/speed);return()=>clearInterval(t)},[playing,speed,refs.length])
 function apply(){const next=text.split(/[，,\s]+/).map(Number).filter((x)=>Number.isInteger(x)&&x>=0).slice(0,24);if(next.length>=4){setRefs(next);setText(next.join(', '))}}
 return <><ExperimentHeader experiment={experiment} eyebrow="操作系统实验 02"/><PageStory/>{review}<div className="explore-heading"><span>自由探索 · 同一引用串，三种淘汰策略</span><h2>每次缺页时，谁应该离开内存？</h2><p>逐项读取页面引用，观察内存帧变化、被淘汰页面和累计缺页次数。</p></div><div className="pager-controls"><label><span>页面引用串</span><input value={text} onChange={(e)=>setText(e.target.value)} onKeyDown={(e)=>{if(e.key==='Enter')apply()}}/><button onClick={apply}>应用</button></label><label><span>物理帧数：<b>{frames}</b></span><input type="range" min="2" max="5" value={frames} onChange={(e)=>setFrames(Number(e.target.value))}/></label></div><section className="pager-lab"><div className="pager-reference"><span>页面引用序列</span><div>{refs.map((page,i)=><button className={`${i===index?'active':''} ${i<index?'passed':''}`} key={i} onClick={()=>{setIndex(i);setPlaying(false)}}>{page}<i>{i+1}</i></button>)}</div></div><div className="pager-toolbar"><button disabled={index===0} onClick={()=>setIndex((v)=>v-1)}>← 上一步</button><button className="pager-play" onClick={()=>{if(index===refs.length-1)setIndex(0);setPlaying((v)=>!v)}}>{playing?'暂停':index===refs.length-1?'重新播放':'▶ 自动播放'}</button><button disabled={index===refs.length-1} onClick={()=>setIndex((v)=>v+1)}>下一步 →</button><select value={speed} onChange={(e)=>setSpeed(Number(e.target.value))}><option value={.75}>0.75×</option><option value={1}>1×</option><option value={1.5}>1.5×</option></select></div><div className="pager-grid">{runs.map((run,i)=><PagerPanel key={run.key} algo={run.key} state={states[i]} total={index+1}/>)}</div><div className="pager-comparison"><strong>当前比较</strong><p>{comparison(states,index+1)}</p></div></section><LearningCycle experimentId="page-replacement" prediction={{question:'LRU 在缺页且内存已满时淘汰哪个页面？',options:['最早进入内存的页面','最长时间未被访问的页面','未来最晚访问的页面'],answer:'最长时间未被访问的页面',explanation:' LRU 根据过去的最近使用时间作出选择。'}} operation={{title:'改变物理帧数比较缺页率',instruction:'使用默认引用串，分别设置 3 帧和 4 帧并播放到最后，记录三种算法的缺页次数。'}} observation={`当前处理第 ${index+1} 次引用（页面 ${refs[index]}）：${states.map((s,i)=>`${Object.values(ALGOS)[i].name} ${s.faults} 次缺页`).join('，')}。`} summaryPrompt="FIFO、LRU 和 OPT 分别依据什么信息选择淘汰页面？"/></>
}
function PagerPanel({algo,state,total}){return <article className={`pager-panel ${state.fault?'fault':'hit'}`}><header><div><span>{ALGOS[algo].idea}</span><h3>{ALGOS[algo].name}</h3></div><i>{state.fault?'缺页 Fault':'命中 Hit'}</i></header><div className="memory-frames">{state.frames.map((page,i)=><div className={page===state.loaded?'loaded':page===state.replaced?'replaced':''} key={i}><span>Frame {i+1}</span><strong>{page??'—'}</strong></div>)}</div><p>{state.message}</p><footer><span>缺页 <b>{state.faults}</b></span><span>命中 <b>{state.hits}</b></span><span>缺页率 <b>{(state.faults/total*100).toFixed(0)}%</b></span></footer></article>}
function simulate(refs,count,algo){let slots=Array(count).fill(null),faults=0,hits=0,pointer=0;const last=new Map(),steps=[];refs.forEach((page,index)=>{let fault=!slots.includes(page),replaced=null,loaded=null;if(!fault){hits++;last.set(page,index);steps.push(snapshot(`页面 ${page} 已在内存中，无需置换。`));return}faults++;let target=slots.indexOf(null);if(target<0){if(algo==='fifo'){target=pointer;pointer=(pointer+1)%count}else if(algo==='lru'){target=slots.reduce((best,p,i)=>((last.get(p)??-1)<(last.get(slots[best])??-1)?i:best),0)}else{target=chooseOpt(slots,refs,index)}replaced=slots[target]}slots[target]=page;loaded=page;last.set(page,index);if(algo==='fifo'&&replaced===null)pointer=(target+1)%count;steps.push(snapshot(replaced===null?`缺页：空闲帧装入页面 ${page}。`:`缺页：淘汰页面 ${replaced}，装入页面 ${page}。`));function snapshot(message){return{frames:[...slots],fault,hits,faults,replaced,loaded,message}}});return steps}
function chooseOpt(slots,refs,index){let best=0,distance=-1;slots.forEach((page,i)=>{const next=refs.slice(index+1).indexOf(page);const d=next<0?Infinity:next;if(d>distance){distance=d;best=i}});return best}
function comparison(states,total){const min=Math.min(...states.map((s)=>s.faults));const winners=states.map((s,i)=>s.faults===min?Object.keys(ALGOS)[i]:null).filter(Boolean).map((key)=>ALGOS[key].name).join('、');return `处理 ${total} 个页面后，${winners} 的累计缺页数最少（${min} 次）。OPT 使用未来信息，只作为理论上界。`}

function PageStory(){
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      setStep((v) => {
        if (v === STORY.length - 1) {
          setPlaying(false);
          return v;
        }
        return v + 1;
      });
    }, 8200);
    return () => clearTimeout(t);
  }, [playing, step]);

  return (
    <section className="transformer-story pager-story">
      <header className="story-intro">
        <div>
          <span className="story-kicker">动画导学 · 虚拟内存与页面置换</span>
          <h2>内存放不下时，必须决定保留谁</h2>
          <p>沿一条页面引用串，穿透虚拟内存、命中极速、缺页开销，深度对比 FIFO、LRU 与 OPT 三大策略原理。</p>
        </div>
        <div className="pager-story-status">
          <span>虚拟内存体系</span>
          <strong>Page ➔ Frame</strong>
          <small>容量有限 · 按需调页 · 淘汰置换</small>
        </div>
      </header>

      <nav className="story-timeline" style={{ '--story-steps': STORY.length }}>
        {STORY.map((x, i) => (
          <button
            key={x[0]}
            className={`${step === i ? 'active' : ''} ${i < step ? 'passed' : ''}`}
            onClick={() => {
              setStep(i);
              setPlaying(false);
            }}
          >
            <i>{i < step ? '✓' : i + 1}</i>
            <span>{x[0]}</span>
          </button>
        ))}
      </nav>

      <div className="story-stage" key={step}>
        <div className="story-copy">
          <span>0{step + 1} · {step === 0 ? '内存困境' : step === 1 ? '极速命中' : step === 2 ? '缺页风暴' : step === 3 ? 'FIFO 逻辑' : step === 4 ? 'LRU 核心' : step === 5 ? 'OPT 上帝视角' : '工程全景'}</span>
          <h3>{STORY[step][1]}</h3>
          <p>{pageStoryText(step)}</p>
          <aside>
            <strong>为什么重要？</strong>
            <p>{STORY[step][2]}</p>
          </aside>
        </div>

        <div className="story-visual page-story-rich-canvas">
          <PageStoryVisual step={step} />
        </div>
      </div>

      <footer className="story-controls">
        <button disabled={!step} onClick={() => setStep(step - 1)}>← 上一步</button>
        <button className="story-play" onClick={() => {
          if (step === STORY.length - 1) setStep(0);
          setPlaying((v) => !v);
        }}>
          {playing ? '暂停讲解' : '▶ 自动播放'}
        </button>
        <button disabled={step === STORY.length - 1} onClick={() => setStep(step + 1)}>下一步 →</button>
      </footer>
    </section>
  );
}

function PageStoryVisual({ step }) {
  const refs = [1,2,3,1,4,2,1,5]
  const algorithm = ['fifo','lru','fifo','fifo','lru','opt','fifo'][step]
  const runs = ['fifo','lru','opt'].map(a => simulate(refs,3,a))
  const indices = [[0,1,2],[2,3],[3,4],[2,3,4,5],[2,3,4,5],[2,3,4,5],[3,4,5,6,7]][step]
  return <Frames key={step} count={indices.length} delay={1500}>{i=>{
    const index = indices[i], current = refs[index]
    const state = runs[['fifo','lru','opt'].indexOf(algorithm)][index]
    const action = state.fault ? state.replaced == null ? '装入空帧' : '淘汰 ' + state.replaced : '命中'
    return <Scene title={'访问页 ' + current + ' · 第 ' + (index+1) + ' 次访问'}
      value={step===6?'累计缺页次数':algorithm.toUpperCase() + ' · ' + action}
      note={step===6?'同一引用串、三个物理帧，比较各策略累计缺页次数。':state.message+' '+pageStoryText(step)}>
      <Cells items={refs} active={index} done={index}/>
      {step===6 ? runs.map((r,k)=><div key={k} className="fault-row"><b>{['FIFO','LRU','OPT'][k]}</b><div className="capacity-track"><i style={{width:r[index].faults/refs.length*100+'%'}}/></div>{r[index].faults}</div>) :
        <Cells round items={state.frames.map(x=>x??'–')} active={state.frames.indexOf(current)} />}
    </Scene>
  }}</Frames>
}
function pageStoryText(i){return['程序看到的是较大的虚拟地址空间，真正运行时只有部分页面被装入物理内存。','访问页面时先检查它是否已在物理帧中；若存在，本次访问就是命中。','若页面不在内存，就发生缺页；内存已满时必须先淘汰一个页面。','FIFO 把页面按进入内存的时间排队，最早进入者最先被淘汰。','LRU 记录最近使用时间，优先淘汰最久没有访问的页面。','OPT 查看后续引用串，淘汰未来最晚使用或不再使用的页面。','缺页会引发昂贵的磁盘访问；算法目标是在有限帧数下尽量降低缺页率。'][i]}
