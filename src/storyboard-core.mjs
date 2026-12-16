import {hasStageDirection,directionHint} from './teaching-language.mjs'
import {teachingSpec} from './teaching-spec.mjs'
import {ropePlan} from './rope-plan.mjs'
import {layoutBars} from './storyboard-bars.mjs'
import {checkEquation} from './storyboard-check.mjs'
import {checkAnswer} from './answer-check.mjs'
import {checkDiscountAnswer} from './discount-check.mjs'
import {prepareLesson} from './lesson.mjs'
import {auditMotion} from './audit-motion.mjs'

const fail=(code,path,hint)=>{
  const match=/^steps\[(\d+)\]/.exec(path)
  throw Object.assign(Error(hint),{issue:{code,path,step:match?1+Number(match[1]):null,hint}})
}
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const tidy=s=>s.normalize('NFKC').replace(/\s/g,'')
// The two exported schemas and this subset validator share the same source
// of truth. No dynamic evaluation or user-provided schema is accepted.
function validate(x,s,path='') {
  const bad=hint=>fail('schema',path||'story',hint)
  if(s.enum&&!s.enum.includes(x))bad('仅能填写 '+s.enum.join('、'))
  if(s.type==='object') {
    if(!obj(x))bad('需要 JSON 对象')
    for(const k of s.required)if(!Object.hasOwn(x,k))fail('missing',(path?path+'.':'')+k,'请补上 '+k)
    for(const k of Object.keys(x)){
      if(!Object.hasOwn(s.properties,k))bad('删除多余字段 '+k.slice(0,40))
      validate(x[k],s.properties[k],(path?path+'.':'')+k)
    }
  } else if(s.type==='array'){
    if(!Array.isArray(x)||x.length<s.minItems||x.length>s.maxItems)bad('需要 '+s.minItems+' 至 '+s.maxItems+' 项')
    x.forEach((v,i)=>validate(v,s.items,path+'['+i+']'))
  } else if(s.type==='string'){
    if(typeof x!=='string')bad('需要字符串')
    if(s.minLength!=null&&[...x.trim()].length<s.minLength)bad('内容不完整，至少 '+s.minLength+' 字')
    if(s.maxLength!=null&&[...x].length>s.maxLength)bad('请精简至 '+s.maxLength+' 字以内')
    if(s.pattern&&!new RegExp(s.pattern).test(x)){
      if(s.description)fail('sentence',path,s.description)
      bad('标识符以英文字母开头，仅用字母、数字、短横线或下划线')
    }
    if(/<\/?[A-Za-z][^>]*>|[\u0000-\u0008\u000b-\u001f]/.test(x))bad('只填写正文和数学表达式')
  } else if(s.type==='boolean'){
    if(typeof x!=='boolean')bad('请填 true 或 false')
  } else if(['number','integer'].includes(s.type)){
    if(!Number.isFinite(x)||(s.type==='integer'&&!Number.isInteger(x))||x<s.minimum||x>s.maximum||x<=s.exclusiveMinimum)
      bad('数字或坐标超出范围，请检查单位与边界')
  } else throw Error('不支持的协议类型')
}

function validateDraw(steps,sentence) {
  const active=new Map()
  return steps.map((s,i)=>{
    const prev=new Map(active)
    const commands=s.visual.map(v=>({...v,sync:0}))
    const ids=new Set()
    for(const [j,o] of s.visual.entries()) {
      const path='steps['+i+'].visual['+j+']'
      if(ids.has(o.id))fail('identity',path,'同一步同一对象只能操作一次')
      ids.add(o.id)
      if(o.kind==='erase'){
        if(!active.delete(o.id))fail('identity',path,'只能擦除仍存在的对象')
      }else{
        if(active.has(o.id)&&active.get(o.id).kind!==o.kind)fail('identity',path,'同一对象必须保留类型，新对象请用新 id')
        active.set(o.id,o)
      }
    }
    const issue=hint=>fail('rotation','steps['+i+'].turn',hint)
    const instruction=sentence?s.reason+'，'+s.action:s.action
    if(!s.turn&&/(?:转|旋转)(?:动|过|了)?(?:半圈|180\s*°|一百八十度)/.test(instruction))
      issue('文字描述了转半圈，请用 turn 给出中心和上一步的线段 id，不能只画箭头')
    if(s.turn){
      const {x,y,ids}=s.turn
      const used=new Set()
      const near=(a,b)=>Math.abs(a-b)<1e-6
      for(const id of ids){
        const old=prev.get(id)
        if(old?.kind!=='line')issue(id+' 必须是上一步已有的线段')
        const X=2*x-old.x,Y=2*y-old.y,U=2*x-old.x2,V=2*y-old.y2
        const final=[...active.values()].find(t=>t.kind==='line'&&!used.has(t.id)&&(
          (near(t.x,X)&&near(t.y,Y)&&near(t.x2,U)&&near(t.y2,V))||
          (near(t.x,U)&&near(t.y,V)&&near(t.x2,X)&&near(t.y2,Y))))
        if(!final)issue('转动 '+id+' 后应与本步的一条线段重合，请复核中心和终点')
        used.add(final.id)
        let target=commands.find(o=>o.id===final.id)
        const keep=!target
        if(!target){target={...final,sync:0};commands.push(target)}
        target.turn={x,y,keep}
      }
    }
    return commands
  })
}
const tex=s=>s.replaceAll('×','\\times ').replaceAll('÷','\\div ').replaceAll('−','-').replaceAll('＝','=')
function compile(problem,story) {
  if(typeof problem!=='string'||!problem.trim()||problem.length>2000)fail('source','problem','单独传入完整的原题，最多 2000 字')
  if(!obj(story)||!['bars','draw'].includes(story.layout))fail('layout','layout','选择 bars 或 draw')
  const spec=teachingSpec(story.layout)
  const sentence=spec.stepText==='sentence'
  const roles=spec.schema.properties.steps.items.properties.role.enum
  validate(story,spec.schema)
  if(spec.prose==='math')for(const field of ['title','answer']){
    if(hasStageDirection(story[field]))fail('staging',field,directionHint)
  }
  const bars=story.layout==='bars', seen=new Set(), calculations=[]
  let stage=-1
  for(const [i,s] of story.steps.entries()) {
    const path='steps['+i+'].'
    const next=roles.indexOf(s.role)
    if(next<stage||next>stage+1)fail('order',path+'role','缺少或错置讲解阶段，按 '+roles.join(' → ')+' 排列，先说明选法再推导')
    stage=next
    if(!problem.includes(s.cue))fail('source',path+'cue','引用原题中连续的原文作为依据，不得编造或改写条件')
    if(sentence)for(const field of ['reason','action']){
      if(s[field].split('$').length%2===0)fail('formula',path+field,'请在同一半句内用成对的美元符号包住行内公式')
    }
    if(spec.prose==='math'){
      for(const field of ['reason','action','formula']){
        if(hasStageDirection(s[field]))fail('staging',path+field,directionHint)
      }
    }
    if(seen.has(tidy(s.reason))||tidy(s.reason)===tidy(s.action)||tidy(s.reason)===tidy(s.cue))
      fail('reason',path+'reason','说明这一步由哪个具体条件想到，不要重复题干、上一步或操作本身')
    seen.add(tidy(s.reason))
    if(/[\r\n$]/.test(s.formula))fail('formula',path+'formula','只写一行板书，不加美元符号')
    if(bars&&(s.role==='check'||/[=＝]/.test(s.formula))){
      try{checkEquation(s.formula)}catch(e){fail('arithmetic',path+'formula',e.message)}
      if(s.role==='check'&&calculations.includes(tidy(s.formula)))fail('repeat',path+'formula','从答案反算原条件，不要照抄先前等式')
      calculations.push(tidy(s.formula))
    }
  }
  if(stage!==roles.length-1)fail('order','steps','最后还需要独立验算的 check 步骤')
  const sum = checkAnswer(problem,story.answer)
  const answer = sum.status==='unverified' ? checkDiscountAnswer(problem,story.answer) : sum
  if(answer.status==='mismatch')fail('answer','answer',answer.hint)
  let actions
  try{actions=bars?layoutBars(story.steps.map(s=>s.visual)):validateDraw(story.steps,sentence)}
  catch(e){if(e.issue)throw e;fail('layout',e.step?'steps['+(e.step-1)+'].visual':'steps',e.message)}
  const q={...(story.material==='rope'?{rope:ropePlan(story.steps)}:{}),title:story.title,problem,answer:story.answer,...(sentence?{edition:'sentence'}:{}),
    steps:story.steps.map((s,i)=>({text:s.reason+(sentence?'，':'\n')+s.action,add:[tex(s.formula)],actions:actions[i]}))}
  let audit
  try {audit=auditMotion(q)}catch(e){
    const step=Number(e.message.match(/第 (\d+) 步/)?.[1])
    fail('motion',step?'steps['+(step-1)+'].visual':'steps',e.message)
  }
  const doc={title:q.title,questions:[q]}
  try{prepareLesson(doc)}catch(e){
    // A single step can erase or move an earlier shape. Isolate its text.
    for(const [i,{add,text}] of q.steps.entries()){
      const probe=s=>prepareLesson({title:q.title,questions:[{title:q.title,problem:'题',answer:'答',steps:[s,s]}]})
      try{probe({add,text:'题'})}
      catch{fail('formula','steps['+i+'].formula','检查这步的板书语法。中文请放入 LaTeX 的 text 命令，JSON 中反斜线须转义。')}
      try{probe({add:['1'],text})}
      catch{fail('formula','steps['+i+']','检查该步正文中的行内公式。')}
    }
    fail('formula','problem/answer','请核对题干和答案中的公式语法')
  }
  return {doc,audit,arithmetic:calculations.length,version:spec.version,answerCheck:answer.status}
}

export function inspectStory(problem,story){
  try{return {ok:true,status:'candidate',...compile(problem,story)}}
  catch(e){if(e.issue)return {ok:false,status:'repair',issue:e.issue};throw e}
}
