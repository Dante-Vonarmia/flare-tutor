// A material reuses the model's quantities. It never reads the problem, extracts
// an answer from labels or inserts teaching steps. Positions are fractions of one rope.
const close=(a,b)=>Math.abs(a-b)<1e-7
export function ropePlan(steps){
  let span,previous=[0,1],checking=false
  return steps.map(({visual,role},i)=>{
    const reject=hint=>{
      throw Object.assign(Error(hint),{issue:{code:'rope',step:i+1,path:'steps['+i+'].visual',hint}})
    }
    const rows=[1,2,3].map(row=>visual.filter(p=>p.row===row).sort((a,b)=>a.start-b.start)).filter(row=>row.length)
    const end=b=>b.start+b.length
    span??=end(rows[0].at(-1))
    for(const row of rows){
      if(!close(row[0].start,0)||!close(end(row.at(-1))/span,1)||
          row.some((b,j)=>j&&!close(b.start/span,end(row[j-1])/span)))
        reject('同一根绳子每行都要从 0 连续排到相同的全长，不留缺口，剪下的部分也要保留。')
    }
    // A whole-length row is a measurement, not a second physical object.
    const row=rows.filter(r=>r.length>1).at(-1)??rows[0]
    const whole=rows.find(r=>r.length===1&&r!==row)
    const parts=row.map(b=>({a:b.start/span,b:end(b)/span,label:b.label,hot:b.hot}))
    if(parts.some(b=>b.b-b.a<.08))reject('绳段太短，切口会遮住长度。请用普通条带显示这组比例。')
    const reset=role==='check'&&!checking
    checking=role==='check'
    const prior=reset?[0,1]:previous
    const next=[0,...parts.map(p=>p.b)]
    const has=(values,x)=>values.some(y=>close(x,y))
    const cuts=next.filter(x=>!has(prior,x))
    if(!prior.every(x=>has(next,x)))reject('剪口不能移动或消失。验算可从整绳重新开始，其他步骤请保留已有分段。')
    if(cuts.length>1)reject('一次只演示一处新剪口。若需同时比较多个分段，请用普通条带。')
    previous=next
    return {parts,whole:whole?.label||'',cut:cuts[0]??null,reset:reset&&i>0}
  })
}
