import React from 'react'
import {clamp,phase,mix} from './ink.mjs'
import {drawScissors} from './rope-scissors.mjs'
import {ropeTexture,drawEnd,lengthPx as L,heightPx as H,supersample as SS} from './rope-texture.mjs'

import {lessonStyle} from './lesson-styles.mjs'
const uncut={parts:[{a:0,b:1,label:'全长 ？',hot:true}],whole:''}
const width=b=>L*(b.b-b.a)
function pose(frame,i) {
  const parts=frame.parts,n=parts.length,b=parts[i]
  const gap=Math.min(13,48/Math.max(1,n-1))
  const compare=frame.whole||parts.every(p=>p.hot===b.hot)
  const loose=!compare&&!b.hot
  const w=width(b)
  return {
    x:200-L/2+L*b.a+(i-(n-1)/2)*gap,
    y:n===1?119:compare?113:loose?161:105,
    bend:(loose?.22:.067)*Math.min(1,w/90),
    tilt:loose?.047*Math.cos(i*Math.PI):0,
    brightness:loose?.77:1
  }
}

// A circular arc parametrised by centreline length. Letting the cut ends
// relax changes the chord, never the amount of fiber represented.
function point(p,len,t){
  const a=p.bend, w=len/(2*a)
  const angle=p.tilt+a*(1-2*t)
  return {x:p.x+len/2+w*(Math.sin(p.tilt)*Math.cos(a)-Math.sin(angle)),
    y:p.y+w*(Math.cos(angle)-Math.cos(p.tilt)*Math.cos(a)),angle}
}
function drawCord(c,b,path,brightness,unravel){
  const texture=ropeTexture(), w=width(b)
  const edges=[path(0),path(1)]
  const strips=Math.ceil(w/2)
  const nodes=Array.from({length:strips+1},(_,k)=>path(k/strips))
  c.save()
  c.lineCap='round'
  c.beginPath()
  nodes.forEach(({x,y},i)=>i?c.lineTo(x,y+3):c.moveTo(x,y+3))
  for(const [stroke,alpha] of [[26,.048],[23,.115],[19,.25],[15,.33]]){
    c.strokeStyle='rgba(0,0,0,'+alpha+')';c.lineWidth=stroke;c.stroke()
  }
  // Paint small overlapping tangent-aligned sections. Their source intervals
  // are fixed along the original cord, including on backward scroll.
  for(let i=0;i<strips;i++){
    const a=nodes[i],z=nodes[i+1],extent=w/strips
    const extra=i===strips-1?0:Math.min(.96,w-(i+1)*extent)
    c.save();c.translate(a.x,a.y);c.rotate((a.angle+z.angle)/2)
    c.drawImage(texture,(L*b.a+i*extent)*SS,0,(extent+extra)*SS,H*SS,0,-H/2,extent+extra,H)
    c.restore()
  }
  if(brightness<1){
    c.strokeStyle='rgba(23,23,24,'+(1-brightness)+')'
    c.beginPath();nodes.forEach(({x,y},i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    c.lineWidth=19;c.lineCap='butt';c.stroke()
  }
  for(const [i,e] of edges.entries()){
    const at=i?b.b:b.a
    c.save()
    if(at>1e-7&&at<1-1e-7)c.globalAlpha*=unravel(at)
    c.translate(e.x,e.y);c.rotate(e.angle)
    drawEnd(c,0,0,i?1:-1,at>1e-7&&at<1-1e-7)
    c.restore()
  }
  c.restore()
}

function measure(c,x1,x2,y,text,color,above=false){
  const side=above?-1:1
  c.save()
  c.strokeStyle=color;c.lineWidth=1.12
  c.beginPath()
  c.moveTo(x1,y-5*side);c.lineTo(x1,y);c.lineTo(x2,y);c.lineTo(x2,y-5*side)
  c.globalAlpha*=.69;c.stroke();c.globalAlpha/=.69
  c.fillStyle=color
  c.textAlign='center';c.textBaseline='middle'
  c.font='17px KaTeX_Main, "Songti SC", "STSong", "Noto Serif CJK SC", serif'
  if(text)c.fillText(text,(x1+x2)/2,y+18*side,x2-x1+5)
  c.restore()
}

function annotations(ctx,frame,alpha,{ink:cream,accent:mint}){
  if(alpha<=.001)return
  ctx.save();ctx.globalAlpha=alpha
  frame.parts.forEach((b,i)=>{
    const m=pose(frame,i)
    const top=!!frame.whole
    const label=b.label.replace(/([^\d. ])(\d)/g,'$1 $2').replace(/(\d)([米份])/g,'$1 $2')
    measure(ctx,m.x,m.x+width(b),m.y+(top?-24:27),label,b.hot?mint:cream,top)
  })
  if(frame.whole){
    const p=pose(frame,0),i=frame.parts.length-1
    measure(ctx,p.x,pose(frame,i).x+width(frame.parts[i]),151,frame.whole.replace(/(\D)(\d+)(米)/,'$1 $2 $3'),mint)
  }
  ctx.restore()
}

function clipPoint(frame,cut){
  const i=frame.parts.findIndex(b=>b.a<cut&&b.b>cut)
  if(i<0)return null
  const part=frame.parts[i]
  return point(pose(frame,i),width(part),(cut-part.a)/(part.b-part.a))
}
function drawFrame(c,from,to,t,nextCut,arrive,palette){
  const cut=to.cut, split=cut!=null
  const snap=split?.41:0, fall=phase(t,snap,split?.9:.86)
  const relax=phase(t,snap,snap+.11)
  const current=split?clipPoint(from,cut):null
  const standby=nextCut==null?null:clipPoint(to,nextCut)
  const blades=(layer)=>{
    if(current&&t<.69){
      const lift=phase(t,.46,.69),come=arrive?1-phase(t,0,.23):0
      const open=1-phase(t,.19,.5)+.22*lift
      c.save();c.globalAlpha=(1-lift)*(1-come)
      drawScissors(c,current.x,current.y-28*(lift+come),open,1.12,layer);c.restore()
    }
    if(standby&&t>.73){
      const a=phase(t,.73,1)
      c.save();c.globalAlpha=a
      drawScissors(c,standby.x,standby.y-26*(1-a),1,1.12,layer);c.restore()
    }
  }
  blades('back')
  if(t<snap){
    from.parts.forEach((b,i)=>{
      const m=pose(from,i)
      drawCord(c,b,u=>point(m,width(b),u),m.brightness,()=>1)
    })
  }else{
    to.parts.forEach((b,i)=>{
      const mid=(b.a+b.b)/2
      const j=from.parts.findIndex(part=>part.a<=mid&&part.b>=mid)
      const old=from.parts[j],start=pose(from,j),end=pose(to,i)
      const bounce=split&&end.y>start.y+12?Math.sin(fall*Math.PI*1.42)*fall*(1-fall)*-26:0
      function path(u){
        const a=point(start,width(old),(b.a-old.a+(b.b-b.a)*u)/(old.b-old.a))
        const z=point(end,width(b),u)
        return {x:mix(a.x,z.x,fall),y:mix(a.y,z.y,fall)+bounce,angle:mix(a.angle,z.angle,fall)}
      }
      drawCord(c,b,path,mix(start.brightness,end.brightness,fall),a=>Math.abs(a-cut)<1e-6?relax:1)
    })
  }
  blades('front')
  annotations(c,from,1-phase(t,.02,.23),palette)
  annotations(c,to,phase(t,.65,.97),palette)
}

function paint(canvas,plan,p,palette){
  const ctx=canvas.getContext('2d')
  const scale=Math.min(canvas.width/400,canvas.height/248)
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.setTransform(scale,0,0,scale,(canvas.width-400*scale)/2,(canvas.height-248*scale)/2)
  const i=Math.min(plan.length-1,Math.floor(p))
  const before=plan[i-1]||uncut,after=plan[i]
  const t=clamp(p-i)
  const next=plan[i+1]?.reset?null:plan[i+1]?.cut
  if(after.reset){
    // Verification retraces the same cuts on the original whole, no extra rope.
    if(t<.33)drawFrame(ctx,uncut,before,1-t/.33,null,false,palette)
    else drawFrame(ctx,uncut,after,(t-.33)/.67,next,true,palette)
  }else drawFrame(ctx,before,after,t,next,false,palette)
}

export default function RopeBoard({plan,p,title,palette=lessonStyle()}){
  const canvas=React.useRef(null),current=React.useRef(p)
  current.current=p
  React.useLayoutEffect(()=>{
    const el=canvas.current
    const resize=()=>{
      const ratio=Math.min(3,Math.max(2,window.devicePixelRatio||1))
      el.width=Math.max(1,Math.round(el.clientWidth*ratio))
      el.height=Math.max(1,Math.round(el.clientHeight*ratio))
      paint(el,plan,current.current,palette)
    }
    const observer=new ResizeObserver(resize)
    observer.observe(el)
    resize()
    document.fonts.ready.then(()=>{if(el===canvas.current)resize()})
    return ()=>observer.disconnect()
  },[plan,palette])
  React.useLayoutEffect(()=>{paint(canvas.current,plan,p,palette)},[plan,p,palette])
  const active=plan[Math.round(p)-1]
  return <canvas ref={canvas} role="img" data-scene="rope" data-progress={p.toFixed(3)}
    aria-label={title+' '+(active?active.parts.map(b=>b.label).join('，'):'一根完整的绳子')}
    style={{display:'block',width:'100%',height:'100%'}}/>
}
