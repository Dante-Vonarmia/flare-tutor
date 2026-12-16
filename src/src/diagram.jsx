import React from 'react'
import {clamp,lerp} from './ink.mjs'
import {shapesFor} from './scene-index.mjs'
import {boardInk} from './lettering.mjs'

function mark(s,i,colors,prefix) {
  const {kind,a,b,style:m={}}=s
  const draw=clamp(m.draw??1), opacity=clamp(m.opacity??1)
  if(opacity<.001||draw<.0001) return null
  const color=colors[m.color]||colors.ink
  if(kind==='label') {
    return <text key={i} x={a[0]} y={a[1]} fill={color} opacity={opacity}
      textAnchor={m.anchor||'middle'} dy="0.33em"
      data-variable={m.italic?'':undefined}
      fontSize={m.size} stroke="none">{s.text}</text>
  }
  if(kind==='dot') return <circle key={i} cx={a[0]} cy={a[1]} r={m.r??3.4} opacity={opacity} fill={m.orb&&prefix?'url(#'+prefix+'-node-'+(m.color||'ink')+')':color}/>
  const paint={stroke:m.width===0?'none':color,strokeWidth:m.width??1.8,
    fill:m.facet&&prefix&&colors[m.fill]?'url(#'+prefix+'-face-'+m.fill+')':colors[m.fill]||'none',fillOpacity:(m.fillOpacity??1)*draw,opacity,
    strokeLinecap:'round',strokeLinejoin:'round',strokeDasharray:m.dash?'4 5':undefined}
  if(kind==='line'||kind==='arrow') {
    const [x,y]=lerp(a,b,draw)
    const stem=<line key={i} x1={a[0]} y1={a[1]} x2={x} y2={y} {...paint}/>
    if(kind==='line') return stem
    const angle=Math.atan2(y-a[1],x-a[0])*180/Math.PI
    const length=Math.min(1,Math.hypot(y-a[1],x-a[0])/11)
    return <g key={i}>{stem}<path d="M1,0 L-8,-4 L-6,0 L-8,4 Z"
      transform={'translate('+x+' '+y+') rotate('+angle+') scale('+length+')'} fill={color} opacity={opacity}/></g>
  }
  if(draw<1) {
    if(m.dash) paint.opacity*=draw
    else {paint.pathLength=1000;paint.strokeDasharray=1000*draw+' 1001'}
  }
  if(kind==='rect')return <rect key={i} x={a[0]} y={a[1]} width={s.width} height={s.height} rx={m.rx||0} {...paint}/>
  if(kind==='ellipse')return <ellipse key={i} cx={a[0]} cy={a[1]} rx={s.rx} ry={s.ry} {...paint}/>
  const props={...paint,points:s.points.map(pt=>pt.join(',')).join(' ')}
  return kind==='poly'?<polyline key={i} {...props}/>:<polygon key={i} {...props}/>
}

export default function Diagram(props) {
  const {scene,p,theme,mint,title,palette,solid}=props
  const colors={mint,ink:theme.colors.lightText,bg:theme.colors.darkBackground,
    dim:palette?.dim||'#939690',muted:palette?.muted||'#51555a',onBar:palette?.onBar,
    base:palette?.base,focus:palette?.focus}
  const styled=shape=>{
    const s=boardInk(scene,shape)
    if(!solid)return s
    if(s.kind==='label')return {...s,style:{...s.style,color:'onBar'}}
    if(s.kind==='rect')return {...s,style:{...s.style,color:'bg',width:1.2,
      fill:s.style.color==='mint'?'focus':'base',fillOpacity:1,rx:2}}
    return s
  }
  return <svg width="100%" height="100%" viewBox="0 0 400 248" role="img"
    aria-label={title} data-scene={scene.kind} data-progress={p.toFixed(3)} style={{display:'block'}}>
    {shapesFor(scene,p).map((s,i)=>mark(styled(s),i,colors))}
  </svg>
}
