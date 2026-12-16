import {scenes,shapesFor} from './src/scene-index.mjs'

export function medianInput(text) {
  if(!/中位数|\bmedian\b/i.test(text))return
  const match=text.replaceAll('−','-').match(/-?\d+(?:\.\d+)?(?:\s*[,，、]\s*-?\d+(?:\.\d+)?){2,}/)
  if(!match)return
  const values=match[0].split(/[,，、]/).map(Number)
  if(values.length<=10 && values.every(n=>Number.isFinite(n)&&String(n).length<=5))return values
}

function validateObjects(steps) {
  const active=new Map()
  for(const commands of steps){
    if(!Array.isArray(commands)||commands.length>40)throw Error('每步最多 40 个操作')
    for(const a of commands) {
      if(!a||typeof a.id!=='string'||!a.id.trim()||!['point','line','circle','label','box','arrow','erase'].includes(a.kind))
        throw Error('无效的板书动作')
      if(a.sync!=null&&(!Number.isInteger(a.sync)||a.sync<0||a.sync>=commands.length))throw Error('同步动作超出当前步骤')
      if(a.turn&&(a.kind!=='line'||![a.turn.x,a.turn.y].every(Number.isFinite)))throw Error('半圈旋转需要线段和有效的转动中心')
      if(a.kind==='erase') {
        if(!active.delete(a.id)) throw Error('只能擦除已有对象')
        continue
      }
      if(![a.x,a.y,a.x2,a.y2].every(Number.isFinite)||a.x<0||a.x>400||a.y<0||a.y>248||
        a.x2<0||a.x2>400||a.y2<0||a.y2>248)throw Error('图形坐标应在 400 × 248 内')
      if(a.kind==='label'&&(!a.text?.trim()||a.text.length>22))throw Error('用短标签标出对象')
      if(a.kind==='box'&&(a.x===a.x2||a.y===a.y2))throw Error('矩形的宽与高都必须大于零')
      if(['line','arrow','circle','box'].includes(a.kind)&&a.x===a.x2&&a.y===a.y2)throw Error('线段不能缩为一个点')
      if(a.kind==='circle') {
        const r=Math.hypot(a.x-a.x2,a.y-a.y2)
        if(a.x-r<0||a.x+r>400||a.y-r<0||a.y+r>248)throw Error('圆超出画布')
      }
      active.set(a.id,a)
    }
  }
}

export function sceneFor(q,figure) {
  const n=q.steps.length
  let scene=q.scene
  if(!scene&&figure.length)scene={kind:'construct',params:{shapes:figure}}
  if(!scene&&q.steps.some(s=>s.actions?.length))scene={kind:'constructionPlan',params:{steps:q.steps.map(s=>s.actions||[])}}
  if(!scene) {
    const values=medianInput(q.problem)
    if(values)scene={kind:'median',params:{values}}
  }
  if(!scene)return null
  if(!Object.hasOwn(scenes,scene.kind))throw Error('无法演示这种操作')
  // Additional teaching stops can expose intermediate constructions without
  // changing the original animation's mathematical time or its final state.
  const stops=q.steps.some(s=>s.at!==undefined)?q.steps.map(s=>s.at):null
  if(stops&&(stops.some((v,i)=>!Number.isFinite(v)||v<=(stops[i-1]??0))||
    !Number.isInteger(stops.at(-1))||stops.at(-1)>n||
    !Array.from({length:stops.at(-1)},(_,i)=>i+1).every(k=>stops.includes(k))))
    throw Error('动画停点必须依次递增，并保留所有原始整数步骤')
  const params={...scene.params,count:stops?.at(-1)??n}
  if(scene.kind==='median'&&(!Array.isArray(params.values)||params.values.length<2||params.values.length>12||!params.values.every(Number.isFinite)))throw Error('请提供 2 到 12 个有效观测值')
  if(scene.kind==='constructionPlan') {
    if(!Array.isArray(params.steps)||params.steps.length!==params.count)throw Error('动作与步骤数不一致')
    validateObjects(params.steps)
  }
  const result={kind:scene.kind,params,...(stops?{stops:[0,...stops]}:{})}
  for(let i=1;i<=n;i++) {
    const items=shapesFor(result,i)
    if(!items.length||items.length>750||items.some(s=>[s.a,s.b,...(s.points||[])].filter(Boolean).some(pt=>!pt.every(Number.isFinite))))
      throw Error('图形缺少有效的坐标')
  }
  return result
}
