import React from 'react'
import {sampleUnits} from './unit-motion.mjs'

function tint(base,focus,t){
  if(t===0)return base
  if(t===1)return focus
  const rgb=[1,3,5].map(i=>Math.round(parseInt(base.slice(i,i+2),16)*(1-t)+parseInt(focus.slice(i,i+2),16)*t))
  return 'rgb('+rgb.join(',')+')'
}
function note(mark,s){
  const {type,label,anchor='middle',id,reveal,accent}=mark
  let {cx,y}=mark, path
  if(type==='cap'){
    const {left,right,below}=mark
    const at=y+(below?9:-9)
    path='M'+left+' '+y+' V'+at+' H'+right+' V'+y
    cx=(left+right)/2
    y=at+(below?25:-12)
  }else if(type==='brace'){
    const {end,y1,y2}=mark, mid=(y1+y2)/2
    path='M'+(end+12)+' '+y1+' h8 V'+(mid-7)+' l7 7 -7 7 V'+y2+' h-8'
    cx=end+37
    y=mid+6
  }
  const color=accent?s.accent:s.ink
  return <g key={id} data-mark={id} fill={color} opacity={reveal}>
    {path&&<path d={path} stroke={color} strokeWidth="1.5" fill="none" pathLength="1"
      strokeDasharray={reveal<1?reveal+' 1':undefined}/>}
    <text x={cx} y={y} textAnchor={type==='brace'?'start':anchor}>{label}</text>
  </g>
}

// Every drawable card has its own stable SVG node, including when the
// numerical expression changes. Only the temporary trial copies disappear.
export default function CountBoard({plan,p,style:s,title}) {
  const {items,marks,dx,height,kind}=sampleUnits(plan,p)
  const gap=Math.min(dx*.18,1.25), width=dx-gap
  const base=s.base||s.ink,focus=s.focus||s.accent
  return <svg viewBox="0 0 500 304" role="img" aria-label={title} width="100%" height="100%"
    data-scene="units" data-grouping={kind} data-progress={p.toFixed(3)} style={{display:'block'}}>
    {items.map(item=>{
      const {id,left,y,copy,orange,opacity,strike}=item
      return <g key={id} data-unit={id} data-copy={copy?'trial':undefined}
        transform={'translate('+(left+gap/2)+' '+y+')'} opacity={opacity}>
        <rect width={width} height={height} rx={Math.min(1.45,dx*.14)}
          fill={tint(base,focus,orange)} fillOpacity={copy ? .49 : 1}/>
        {copy&&strike>0&&<path d={'M1 '+(height-5)+' L'+(width-1)+' 5'}
          stroke={s.accent} strokeWidth="1.7" pathLength="1" strokeDasharray={strike+' 1'}/>}
      </g>
    })}
    <g fontSize="19">{marks.map(m=>note(m,s))}</g>
  </svg>
}
