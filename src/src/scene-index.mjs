import {clamp,phase,lerp,line,arrow,dot,circle,rect,label} from './ink.mjs'

// A learner can create diagrams consisting of named objects and actions.
// The interpreter has no access to DOM methods or user-supplied JavaScript.
export function constructionPlan(p,{steps}) {
  const objects=new Map()
  const guides=[]
  for(let i=0;i<steps.length && i<p;i++) {
    const commands=steps[i]
    commands.forEach((op,j)=>{
      const order=op.sync??j
      const t=phase(p-i,.42*order/commands.length,.58+.42*(order+1)/commands.length)
      const was=objects.get(op.id)
      if (op.kind==='erase') {
        if(t===1) objects.delete(op.id)
        else if(was) objects.set(op.id,{...was,opacity:1-t})
        return
      }
      const a=[op.x,op.y], b=[op.x2,op.y2]
      if(op.turn&&p-i<1){
        const {x,y,keep}=op.turn
        const angle=Math.PI*(phase(p-i)-1), c=Math.cos(angle),s=Math.sin(angle)
        const spin=([u,v])=>[x+(u-x)*c-(v-y)*s,y+(u-x)*s+(v-y)*c]
        if(keep)guides.push(line(a,b,{color:'dim',width:1.5}))
        objects.set(op.id,{...op,a:spin(a),b:spin(b),hot:true,opacity:1,draw:1})
        return
      }
      if(was && was.kind===op.kind) {
        const pos=lerp(was.a,a,t), end=lerp(was.b,b,t)
        objects.set(op.id,{...op,a:pos,b:end,opacity:1,draw:1})
      } else objects.set(op.id,{...op,a,b,draw:t,opacity:clamp(t*3)})
    })
  }
  return guides.concat(Array.from(objects.values(),s=>{
    const style={draw:s.draw,opacity:s.opacity,color:s.hot?'mint':'ink',width:s.hot?2.6:1.7}
    const {a,b}=s
    if (s.kind==='label') return label(a,s.text,{...style,size:18,halo:true})
    if (s.kind==='point') return [dot(a,style),s.text&&label([a[0],a[1]-16],s.text,{...style,halo:true})]
    if (s.kind==='arrow') return arrow(a,b,style)
    if (s.kind==='line') return line(a,b,style)
    if (s.kind==='circle') return circle(a,Math.hypot(b[0]-a[0],b[1]-a[1]),style)
    if (s.kind==='box') return rect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]),{...style,fill:style.color,fillOpacity:.09})
  }))
}

export const scenes=Object.freeze({constructionPlan})
export function shapesFor(scene,p){ return constructionPlan(p,scene.params).flat(Infinity).filter(Boolean) }
