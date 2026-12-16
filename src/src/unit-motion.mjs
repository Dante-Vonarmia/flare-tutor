import {clamp,phase,mix} from './ink.mjs'

// Each item owns a permanent identity. The first a and last a items form
// the matched pairs. The middle d items are the removable difference.
export function unitLayout(f,kind,splitFirst=false){
  const {more,less,total:n,difference:d,larger:b,smaller:a,unit}=f
  const trial=['split','tryMore','overcount'].includes(kind)
  const h=n/2
  const dx=Math.min(264/b,448/n,splitFirst?304/(h+d):Infinity,22), height=49
  const x=trial?Math.min(126,390-(h+d)*dx):126
  const span=trial?h:a, edge=x+b*dx, join=x+a*dx
  const top=100, low=174, items=[],marks=[]
  const qty=k=>k+' '+unit
  const text=(id,cx,y,label,accent=false,anchor='middle')=>marks.push({id,cx,y,label,accent,anchor})
  const cap=(id,left,right,y,label,below=false,accent=false)=>{
    marks.push({id,left,right,y,label,below,accent,type:'cap'})
  }
  const brace=(end,y1,y2,k)=>marks.push({id:'sum',type:'brace',end,y1,y2,label:qty(k)})
  const put=(id,left,y,orange=false,copy=false)=>items.push({id,left,y,orange:+orange,copy})
  const row=(start,num,left,y,orange=false,copy=false)=>{
    for(let i=0;i<num;i++)put(start+i,left+i*dx,y,orange,copy)
  }
  const pair=(count,up=top,down=low)=>{
    row(0,count,x,up)
    row(b,a,x,down)
    if(count>a)row(count,b-count,x+a*dx,down)
  }
  const names=(up=top,down=low,values=false)=>{
    for(const [key,label,cy] of [['more',more,up],['less',less,down]]){
      text(key,x-22,cy+31,label,false,'end')
      if(values)text(key+'Qty',x+(key==='more'?values[0]:values[1])*dx+15,cy+31,
        qty(key==='more'?values[0]:values[1]),false,'start')
    }
  }
  const excess=(y=top)=>{
    row(a,d,join,y,true)
    cap('extra',join,edge,y-9,qty(d),false,true)
  }
  if(kind==='inventory'||kind==='combine'){
    const left=(500-n*dx)/2
    if(kind==='inventory'){
      // The two halves can separate without crossing each other.
      for(let j=0;j<n;j++){
        const id=!splitFirst||n%2?j:j<h?j:j<h+a?b+j-h:j-a
        put(id,left+j*dx,130)
      }
      cap('whole',left,left+n*dx,120,qty(n))
    }else{
      row(0,a,left,130)
      row(a,d,left+a*dx,130,true)
      row(b,a,left+b*dx,130)
      cap('high',left,left+b*dx,120,qty(b))
      cap('low',left+b*dx,left+n*dx,120,qty(a))
      cap('whole',left,left+n*dx,189,qty(n),true)
    }
  }else if(trial){
    pair(span)
    names()
    if(kind==='split'){
      text('highQty',x+h*dx+14,top+31,qty(h),false,'start')
      text('lowQty',x+h*dx+14,low+31,qty(h),false,'start')
    }else{
      row(n,d,x+h*dx,top,true,true)
      cap('trial',x+h*dx,x+(h+d)*dx,91,'另加 '+qty(d),false,true)
      if(kind==='overcount')brace(x+(h+d)*dx,top,low+height,n+d)
      else text('trialHigh',x+(h+d)*dx+12,top+31,qty(h+d),false,'start')
      if(kind!=='overcount' || dx*d>70)text('lowQty',x+h*dx+14,low+31,qty(h),false,'start')
    }
  }else if(kind==='compare'||kind==='included'){
    pair(a)
    if(kind==='included')excess()
    else row(a,d,join,top)
    names()
    brace(edge,top,low+height,n)
  }else if(['setAside','remainder','share','ready'].includes(kind)){
    const tray=(500-d*dx)/2, inHand=kind==='ready'
    if(kind==='remainder'){
      const left=(500-2*a*dx)/2
      row(0,a,left,158)
      row(b,a,left+a*dx,158)
      cap('remaining',left,left+2*a*dx,217,qty(2*a),true)
    }else{
      pair(a,122,196)
      names(122,196,kind==='setAside'?null:[a,a])
    }
    const left=inHand?join:tray
    row(a,d,left,49,true)
    text('aside',left+d*dx/2,36,qty(d),true)
  }else if(kind==='return'||kind==='difference'){
    pair(a)
    names(top,low,[b,a])
    if(kind==='difference')excess()
    else row(a,d,join,top,true)
  }else throw Error('Unknown unit grouping')
  return {items,marks,dx,height,kind}
}

// A pure function of the same scroll cursor that drives the formula. No
// per-card clocks, DOM playback, or irreversible mutations on a backward seek.
export function sampleUnits(plan,p){
  const {facts:f,frames}=plan
  const {total:n,smaller:a,larger:b,difference:d}=f
  const k=Math.max(0,Math.min(frames.length-1,Math.ceil(p)-1)),u=clamp(p-k)
  const splitFirst=frames.some(kind=>['split','tryMore','overcount'].includes(kind))
  const to=unitLayout(f,frames[k],splitFirst)
  const from=k?unitLayout(f,frames[k-1],splitFirst):{items:[],marks:[]}
  const prev=new Map(from.items.map(v=>[v.id,v])),next=new Map(to.items.map(v=>[v.id,v]))
  const items=[]
  const delta=next.get(0).left-(prev.get(0)?.left??0)
  const stagger=(i,count,t0=0,t1=1,duration=.3)=>{
    const start=t0+(t1-t0-duration)*i/Math.max(1,count-1)
    return phase(u,start,start+duration)
  }
  for(const id of new Set([...next.keys(),...prev.keys()])){
    const l=prev.get(id),r=next.get(id)
    if(!l||!r){
      const item=r||l
      const enter=!l
      const t=item.copy?stagger(id-n,d,0,enter ? .86 : .34,enter ? .24 : .14):
        stagger(items.length,n,0,.96,Math.min(.22,3/n))
      const opacity=enter?t:1-t
      if(opacity>0)items.push({...item,opacity,y:item.y-(1-opacity)*14,
        strike:enter?+(to.kind==='overcount'):+(from.kind==='overcount')})
      continue
    }
    const extra=id>=a && id<b
    const position=id<a?id:id>=b?id-b:id-a
    const slide=(t0,t1)=>{
      const cells=Math.abs(r.left-l.left)/to.dx
      if(cells<.001)return l.left
      // Always move the leading edge first. A follower can never pass it.
      const rank=(r.left>l.left?500-l.left:l.left)/500
      const shift=(t1-t0)*.42*rank
      return mix(l.left,r.left,phase(u,t0+shift,t0+shift+(t1-t0)*.58))
    }
    let x=slide(.05,.93),y=mix(l.y,r.y,phase(u,.12,.87)),t=phase(u,.1,.75)
    const lifting=r.y===49 && l.y!==49
    if(lifting){
      // Clear the original row before travelling over the matching pieces.
      const fast=to.kind==='remainder'
      t=stagger(position,d,0,fast ? .34 : .62,fast ? .17 : .26)
      y=mix(l.y,r.y,t)
      x=slide(fast ? .34 : .62,.96)
    }else if(from.kind==='inventory'||(from.kind==='remainder' && !extra)){
      // Separate into two lanes, then align the units in each lane.
      const rank=Math.round((l.left-prev.get(0).left)/to.dx)
      const split=to.kind==='split'?n/2:from.kind==='inventory'?b:a
      y=mix(l.y,r.y,stagger(rank%split,split,.01,.46,.22))
      x=slide(.46,.98)
    }else if(to.kind==='combine'||(to.kind==='remainder' && !extra)){
      const start=to.kind==='remainder' && from.kind==='included' ? .34 : .02
      x=slide(start,.66)
      const rank=Math.round((r.left-next.get(0).left)/to.dx)
      y=mix(l.y,r.y,stagger(rank,to.kind==='combine'?n:2*a,.66,.99,.17))
    }else if(['tryMore','overcount','split'].includes(from.kind) && to.kind==='included'){
      const shift=delta*phase(u,.34,.74)
      x=l.left+shift
      if(extra){
        t=stagger(position,d,.34,.86,.23)
        if(id>=n/2){
          x+=(r.left-l.left-delta)*stagger(b-id-1,d/2,.34,.66,.2)
          y=mix(l.y,r.y,stagger(b-id-1,d/2,.66,.98,.2))
        }
      }
    }else if(extra && to.kind==='return'){
      x=slide(.01,.45)
      y=mix(l.y,r.y,stagger(position,d,.45,.97,.23))
    }else if(extra && to.kind==='included'){
      t=stagger(position,d,.06,.9,.26)
    }
    const pulse=to.kind==='difference'&&!extra&&!r.copy?
      Math.sin(Math.PI*stagger(position,a,0,.85,.22)):0
    const strike=r.copy?mix(+(from.kind==='overcount'),+(to.kind==='overcount'),stagger(id-n,d,.04,.86,.24)):0
    items.push({...r,opacity:1,left:x,y:y+(id<a?1:-1)*pulse*5,
      orange:mix(l.orange,r.orange,t),strike})
  }
  const marks=[]
  const old=new Map(from.marks.map(m=>[m.id,m]))
  for(const mark of to.marks){
    const stable=JSON.stringify(mark)===JSON.stringify(old.get(mark.id))
    if(stable)old.delete(mark.id)
    const reveal=stable?1:phase(u,.84,1)
    if(reveal>0)marks.push({...mark,reveal})
  }
  if(u<.18)for(const mark of old.values())marks.push({...mark,reveal:1-phase(u,0,.18)})
  return {kind:to.kind,items,marks,dx:to.dx,height:to.height}
}
