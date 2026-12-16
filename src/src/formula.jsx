import React from 'react'
import {clamp,phase} from './ink.mjs'

// Only the two expressions being transformed are laid out. KaTeX supplies
// the exact glyph positions, including script sizes and fraction baselines.
const Expression=React.memo(function Expression({rows}) {
  return <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
    {rows.map((html,i)=><div key={i} style={{height:rows.length===1?'84%':'49%',width:'100%',display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div style={{flex:'none',whiteSpace:'nowrap'}} dangerouslySetInnerHTML={{__html:html}}/>
    </div>)}
  </div>
})

function measure(layer) {
  const spans=Array.from(layer.querySelectorAll('.katex-html span, .katex-html svg'))
    .filter(el=>!el.children.length&&el.textContent.trim()||el.tagName.toLowerCase()==='svg'||
      el.classList.contains('frac-line')||el.classList.contains('boxpad')&&!el.textContent)
  for(const el of spans) {
    el.style.transform=''
    if(getComputedStyle(el).display==='inline'&&el.tagName.toLowerCase()!=='svg')el.style.display='inline-block'
  }
  const scales=[]
  for (const box of layer.children) {
    const ink=box.querySelector('.katex'), wrap=box.firstElementChild
    const scale=Math.min(1,box.clientWidth/(wrap.offsetWidth+3),box.clientHeight/(ink.offsetHeight+7))
    wrap.style.transform='scale('+scale+')'
    scales.push([wrap,scale])
  }
  return spans.map(el=>{
    const r=el.getBoundingClientRect()
    const factor=scales.find(([wrap])=>wrap.contains(el))?.[1]||1
    return {el,token:el.textContent.trim(),x:r.x+r.width/2,y:r.y+r.height/2,factor}
  })
}

// Match repeated terms one-to-one, with a preference for nearby glyphs.
function pair(old,newer) {
  const pairs=[], pool=new Set(old)
  for(const b of newer) {
    const a=b.token&&[...pool].filter(a=>a.token===b.token)
      .sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y))[0]
    if(a)pool.delete(a)
    pairs.push({a,b})
  }
  return {old:old.map(a=>({a,kept:!pool.has(a)})),pairs}
}

function shift(plan,t) {
  const travel=phase(t,.25,.84)
  for(const {a,kept} of plan.old) {
    a.el.style.opacity=String(kept?1-phase(t,.23,.31):1-phase(t,.13,.42))
  }
  for(const [i,{a,b}] of plan.pairs.entries()) {
    const el=b.el
    if(a) {
      el.style.opacity=String(phase(t,.23,.31))
      const dx=(a.x-b.x)*(1-travel)/b.factor
      const dy=(a.y-b.y)*(1-travel)/b.factor-Math.sin(Math.PI*travel)*Math.min(10,Math.abs(a.x-b.x)*.1)
      el.style.transform='translate('+dx+'px,'+dy+'px)'
    } else {
      const start=.47+.31*i/Math.max(1,plan.pairs.length-1)
      const enter=phase(t,start,start+.20)
      el.style.opacity=String(enter)
      el.style.transform='translateY('+((1-enter)*7)+'px)'
    }
  }
}

const empty=[]
export default function Formula({p,steps,mint,ink}) {
  const root=React.useRef(null)
  const i=Math.max(0,Math.min(p,steps.length))
  const k=Math.max(0,Math.min(steps.length-1,Math.ceil(i)-1))
  const before=k===0||steps[k].reset?empty:steps[k-1].add
  const after=steps[k].add
  const plan=React.useRef(null),time=React.useRef(0)
  time.current=clamp(i-k)
  React.useLayoutEffect(()=>{
    const box=root.current
    const update=()=>{
      if(!box.isConnected||!box.clientWidth)return
      const [a,b]=box.children
      plan.current=pair(measure(a),measure(b))
      shift(plan.current,time.current)
    }
    update()
    const observer=new ResizeObserver(update)
    observer.observe(box)
    document.fonts.ready.then(()=>{if(box===root.current)update()})
    return ()=>observer.disconnect()
  },[before,after])
  React.useLayoutEffect(()=>{if(plan.current)shift(plan.current,time.current)},[p])
  React.useLayoutEffect(()=>{
    const [a,b]=root.current.children
    a.style.visibility=time.current>=.47?'hidden':'visible'
    b.style.visibility=time.current<=.20?'hidden':'visible'
    a.style.color=ink
  },[p,ink])
  return <div ref={root} style={{width:'94%',height:'100%',margin:'auto',position:'relative',fontSize:19,color:mint}}>
    <Expression rows={before}/>
    <Expression rows={after}/>
  </div>
}
