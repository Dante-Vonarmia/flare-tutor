// Rows in a bars storyboard can describe the SAME objects several times.
// Resolve their meaning from the full frame, in source units, before drawing.
// An unknown frame disables unit animation for the entire lesson.
const compact=b=>(b.label??'').replace(/\s/gu,'').replace('？','?')
const at=(b,start,length)=>b && b.start===start && b.length===length
export function discrete(f) {
  if(!f || f.unit==='元')return false
  const {smaller:a,larger:b,difference:d,total:n}=f
  return [a,b,d,n].every(Number.isSafeInteger) && a>0 && d>0 && b<=52 && b-a===d && b+a===n
}

function classify(frame,f){
  const {more,less,smaller:a,larger:b,total:n,difference:d,unit}=f,h=n/2
  const row=i=>frame.filter(piece=>piece.row===i).sort((x,y)=>x.start-y.start)
  const top=row(1),bottom=row(2),sum=row(3)
  if(top.length>2||bottom.length>2||sum.length>3)return null
  const [up,tail]=top,[low,gap]=bottom,[whole,rest]=sum
  const quantity=(bar,value)=>bar && ['',String(value),value+unit].includes(compact(bar))
  const amount=(bar,x,value)=>at(bar,x,value)&&quantity(bar,value)
  const who=(bar,name,value)=>bar && ['',String(value),name+value,name+value+unit,
    ...(typeof value==='number'?[value+unit]:[])].includes(compact(bar))
  if(sum.length===3){
    return top.length===1 && bottom.length===1 && at(up,0,a) && at(low,0,a)
      && who(up,more,'?') && who(low,less,a) && amount(whole,0,a)
      && amount(rest,a,a) && amount(sum[2],2*a,d) ? 'share' : null
  }
  const total=amount(whole,0,n)&&!rest
  if(!top.length&&!bottom.length&&total)return 'inventory'
  if(!up||!low||up.start!==0)return null
  const unknown=who(up,more,'?')&&who(low,less,'?')
  const known=who(up,more,b)&&who(low,less,a)
  if(at(up,0,b)&&!tail&&low.length===a){
    if(!gap && total && known && low.start===b)return 'combine'
    if(low.start!==0)return null
    if(!gap && total && unknown)return 'compare'
    if(gap && !sum.length && known && at(gap,a,d) &&
      (quantity(gap,d)||['差'+d,'差'+d+unit].includes(compact(gap))))return 'difference'
  }
  if(gap)return null
  // These additional pieces are hypothetical. Never include them in the pool.
  if(Number.isInteger(h)&&total&&at(up,0,h)&&low.length===h&&
      who(up,more,h)&&who(low,less,h)){
    if(!tail && low.start===0)return 'split'
    if(amount(tail,h,d)){
      if(low.start===0)return 'tryMore'
      if(low.start===h+d)return 'overcount'
    }
  }
  if(up.length!==a||!at(low,0,a))return null
  if(total && unknown && quantity(tail,d)&&tail.length===d){
    if(tail.start===a)return 'included'
    if(tail.start>=b)return 'setAside'
  }
  if(unknown && amount(whole,0,2*a) &&
      ((!tail && amount(rest,2*a,d)) || (!rest && amount(tail,2*a,d))))return 'remainder'
  if(amount(whole,0,a)&&amount(rest,a,a)&&who(low,less,a)&&tail?.length===d&&quantity(tail,d)){
    if(tail.start===a && who(up,more,a))return 'return'
    if(tail.start>=2*a && who(up,more,'?'))return 'share'
    if(tail.start>=2*a && who(up,more,a))return 'ready'
  }
  return null
}

export function unitPlan(steps,facts){
  if(!discrete(facts) || steps.some(step=>step.visual.some(bar=>typeof bar.label!=='string')))return null
  const frames=steps.map(step=>classify(step.visual,facts))
  if(!frames.length||frames.includes(null))return null
  return {facts,frames}
}
