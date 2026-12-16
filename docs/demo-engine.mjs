import cards from '../examples/cards.json' with {type:'json'}
import triangle from '../examples/triangle.json' with {type:'json'}
import {checkAnswer,parseSumDifference} from '../src/answer-check.mjs'
import {checkDiscountAnswer,parseDiscount} from '../src/discount-check.mjs'
import {decodeDraft} from '../src/authoring.mjs'
import {checkLesson,renderWith} from '../src/render.mjs'

export {authorPrompt} from '../src/authoring.mjs'
export {listStyles} from '../src/render.mjs'
export const examples=Object.freeze({
  cards:cards.problem,triangle:triangle.problem,
  discount:'一个书包原价 120 元，现打六五折。实付多少元？省下多少元？'
})

const review=(code,path,hint)=>({ok:false,status:'review',issue:{code,path,step:null,hint}})
const step=(role,cue,reason,action,formula,visual)=>({role,cue,reason,action,formula,visual})

// A local rule for variations of the cards example. Both renderers consume
// the same tutor/1 story. The reader never executes code from a draft.
function sumStory(problem,{more,less,unit,total:n,difference:d,smaller:a,larger:b}){
  const [totalCue,gapCue]=problem.match(/[0-9０-９]+/gu)
  const qty=value=>value+' '+unit
  function bar(id,row,start,length,value,hot=false,name=''){
    const full=name ? name+' '+value : qty(value)
    const short=String(value)
    // The larger share expands from a to b. The new label must already
    // fit at the beginning of that movement.
    const width=352*(id==='more'?a:length)/n
    const label=width>=10+18*[...full].length ? full : width>=10+12*short.length ? short : ''
    return {id,row,start,length,label,hot}
  }
  const up=(value='?')=>bar('more',1,0,value===b?b:a,value,false,more)
  const low=(value='?',start=0)=>bar('less',2,start,a,value,false,less)
  const extra=start=>bar('extra',1,start,d,d,true)
  const sum=length=>bar('sum',3,0,length,length,true)
  const halves=()=>[sum(a),bar('half',3,a,a,a,true)]
  return {
    version:'tutor/1',layout:'bars',
    title:'为什么要先减去多出的 '+qty(d)+'，再平分？',
    steps:[
      step('observe',totalCue,more+'和'+less+'合起来有 '+qty(n),
        '如果直接平分，两份就一样多了。',String(n),[sum(n)]),
      step('choose',gapCue,more+'实际比'+less+'多 '+qty(d),
        '从'+more+'那份减去多出的部分，两份才会相等。',n+'−'+d,
        [up(),extra(a),low(),sum(n)]),
      step('derive',gapCue,'多出的 '+qty(d)+' 已经算在总数里',
        '减去这部分，两份合起来还剩 '+qty(2*a)+'。',n+'−'+d+'='+2*a,
        [up(),extra(2*a),low(),sum(2*a)]),
      step('derive',totalCue,'剩下的两份都和'+less+'原来的一样多',
        '所以'+less+'有 '+qty(a)+'。',2*a+'÷2='+a,
        [up(),extra(2*a),low(a),...halves()]),
      step('derive',gapCue,'多出的 '+qty(d)+' 原本属于'+more,
        '把它加回一份，'+more+'就有 '+qty(b)+'。',a+'+'+d+'='+b,
        [up(a),extra(a),low(a),...halves()]),
      step('check',gapCue,'用'+more+'的数量减去'+less+'的数量',
        '正好多出 '+qty(d)+'，符合题意。',b+'−'+a+'='+d,
        [up(b),low(a),bar('gap',2,a,d,d,true)]),
      step('check',totalCue,'再把两份原来的数量相加',
        '得到的 '+qty(n)+' 也和题目的总数相同。',b+'+'+a+'='+n,
        [up(b),low(a,b),sum(n)])
    ],
    answer:more+'有 '+qty(b)+'，'+less+'有 '+qty(a)+'。'
  }
}

function discountStory({price,percent,paid,saved,rateText}){
  // Every width represents a share of the original price, including cents.
  const ratio=percent/100
  const bar=(id,row,start,length,label,hot=false)=>({
    id,row,start,length,label:3.52*length>=10+label.length*15?label:'',hot
  })
  const whole=()=>bar('price',1,0,100,price+' 元')
  const rate=()=>bar('rate',2,0,percent,percent+'%',true)
  const payment=()=>bar('paid',3,0,percent,paid+' 元',true)
  const saving=row=>bar('saved',row,percent,100-percent,saved+' 元',true)
  return {
    version:'tutor/1',layout:'bars',
    title:'打'+rateText+'，折数告诉我们付多少，还是省多少？',
    steps:[
      step('observe',String(price),'折扣是按原价计算的',
        '先把原价 '+price+' 元看成完整的 100%。',String(price),[whole()]),
      step('choose',rateText,'一折表示付原价的十分之一',
        '打'+rateText+'就是付原价的 '+percent+'%。',percent+'÷100='+ratio,
        [whole(),rate()]),
      step('derive',rateText,'原价的 '+percent+'% 就是实付金额',
        '用 '+price+' 元乘 '+ratio+'，应付 '+paid+' 元。',price+'×'+ratio+'='+paid,
        [whole(),rate(),payment()]),
      step('derive',String(price),'原价中不用付的部分就是省下的钱',
        '从原价减去实付，省下 '+saved+' 元。',price+'−'+paid+'='+saved,
        [whole(),rate(),payment(),saving(2)]),
      step('check',String(price),'把实付和省下的钱加起来',
        '恰好还原了 '+price+' 元的原价。',paid+'+'+saved+'='+price,
        [whole(),rate(),payment(),saving(3)]),
      step('check',rateText,'再用实付金额除以原价',
        '实付占 '+percent+'%，与'+rateText+'一致。',paid+'÷'+price+'×100='+percent,
        [whole(),rate(),bar('rest',2,percent,100-percent,(100-percent)+'%'),payment(),saving(3)])
    ],
    answer:'实付 '+paid+' 元，省下 '+saved+' 元。'
  }
}

function simulate(problem){
  for(const sample of [cards,triangle]){
    if(problem===sample.problem)return {ok:true,lesson:structuredClone(sample)}
  }
  const discount=parseDiscount(problem)
  if(discount)return {ok:true,lesson:{problem,story:discountStory(discount)}}
  const facts=parseSumDifference(problem)
  if(!facts)return review('scope','problem',
    '本地演示支持整数和差题、单次折扣题和三角形例题。请按例题格式填写，其他题目请在「分镜 JSON」中粘贴分镜。')
  return {ok:true,lesson:{problem,story:sumStory(problem,facts)}}
}

function resolveDraft(problem,reply){
  if(typeof problem!=='string'||!problem.trim()||problem.length>2000)
    return review('source','problem','请提供 1 至 2000 字的完整原题。')
  return reply===null ? simulate(problem) : decodeDraft(problem,reply)
}

// Match the object requested by authorPrompt, including for imported lesson files.
export function storyText(problem,reply=null){
  const draft=resolveDraft(problem,reply)
  if(!draft.ok)return draft
  const report=checkLesson(draft.lesson)
  if(!report.ok)return report
  return {ok:true,text:JSON.stringify(draft.lesson.story,null,2)}
}

export function generate(problem,reply=null,{style,reference=''}={}){
  const draft=resolveDraft(problem,reply)
  if(!draft.ok)return draft
  if(reference.trim()){
    let check=checkAnswer(problem,reference)
    if(check.status==='unverified')check=checkDiscountAnswer(problem,reference)
    if(check.status!=='verified')return review('reference','reference',
      check.hint||'这道题暂不支持自动核对参考答案。请清空参考答案后生成，另行复核。')
  }
  const {lesson}=draft
  const result=renderWith(lesson,()=>__VIEWER__,{style})
  if(!result.ok && reply===null && result.issue.code==='layout')
    return review('layout','problem','这组数量按比例画出时太窄。请调整例题中的数量，或在「分镜 JSON」中调整图示。')
  return result.ok ? {...result,lesson} : result
}
