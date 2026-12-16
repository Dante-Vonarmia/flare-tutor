import {test} from 'node:test'
import {parse} from 'parse5'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {teachingSpec, checkLesson, renderLesson} from './index.mjs'
const load=name=>JSON.parse(readFileSync('examples/'+name+'.json','utf8'))

for(const [name,layout] of [['cards','bars'],['triangle','draw']]){
  test(name+' spec is frozen per call and matches fixture',()=>{
    const spec=teachingSpec(layout)
    assert.equal(spec.version,'tutor/1')
    assert.deepEqual(spec.schema.properties.layout.enum,[layout])
    spec.schema.properties.layout.enum.pop()
    assert.deepEqual(teachingSpec(layout).schema.properties.layout.enum,[layout])
    const x=load(name),before=structuredClone(x)
    const report=checkLesson(x)
    assert.equal(report.ok,true)
    assert.equal(report.status,'candidate')
    assert.equal(report.audit.frames,x.story.steps.length*8+1)
    assert.ok(!('doc' in report))
    assert.deepEqual(x,before)
  })
  test(name+' renders offline with a hashed viewer',()=>{
    const x=load(name),{html,...report}=renderLesson(x)
    assert.deepEqual(report,checkLesson(x))
    assert.match(html,/^<!doctype html>/)
    assert.doesNotMatch(html,/<script[^>]* src=|<link\s|@import\s|<audio\b|<iframe\b/i)
    assert.match(html,/font\/woff2|application\/font-woff2|data:application\/octet-stream/)
    assert.match(html,/Rodrigo Pombo/)
    assert.match(html,/Khan Academy/)
    const hash=createHash('sha256').update(html.match(/<script>([\s\S]*?)<\/script>/)[1]).digest('base64')
    assert.ok(html.includes("script-src 'sha256-"+hash+"'"))
    const data=JSON.parse(html.match(/id="tutor-data" type="application\/json">([\s\S]*?)<\/script>/)[1])
    assert.equal(data.data.questions[0].steps.length,x.story.steps.length)
    assert.equal(data.data.questions[0].scene.kind,'constructionPlan')
    assert.equal(html,renderLesson(x).html)
  })
}
test('Do not execute markup in source text',()=>{
  const input=load('cards')
  input.problem+='</script><b>sample</b>'
  const {html}=renderLesson(input)
  assert.ok(!html.includes('</script><b>sample'))
  const scripts=[]
  const visit=node=>{
    if(node.tagName==='script')scripts.push(node)
    node.childNodes?.forEach(visit)
  }
  visit(parse(html))
  assert.equal(scripts.length,2)
  assert.equal(JSON.parse(scripts[0].childNodes[0].value).data.questions[0].problem[0][0],input.problem)
})
test('Do not generate an HTML file on mathematical or source errors',()=>{
  const cases=[
    [x=>x.story.steps[0].cue='不在原题里','source'],
    [x=>x.story.steps[0].action='把实付那段下移。','staging'],
    [x=>x.story.steps.at(-1).formula='2+2=5','arithmetic'],
    [x=>x.story.steps[1].role='check','order'],
    [x=>x.story.steps[0].extra=true,'schema']
  ]
  for(const [alter,code] of cases){
    const x=load('cards')
    alter(x)
    const result=renderLesson(x)
    assert.equal(result.ok,false)
    assert.equal(result.status,'repair')
    assert.equal(result.issue.code,code)
    assert.ok(result.issue.step>=1)
    assert.ok(!('html' in result))
  }
})
test('Recompute named answers without treating layout checks as proof',()=>{
  const x=load('cards')
  assert.equal(checkLesson(x).answerCheck,'verified')
  assert.equal(checkLesson(load('triangle')).answerCheck,'unverified')
  for(const bad of ['小林有999张。','小林有14张，小悦有22张。','小林有22张，小悦有14本。']){
    x.story.answer=bad
    const result=renderLesson(x)
    assert.equal(result.ok,false)
    assert.equal(result.issue.path,'answer')
    assert(!('html' in result))
  }
})
test('Reject other layouts and wrong versions',()=>{
  assert.throws(()=>teachingSpec('3d'))
  const input=load('triangle')
  input.story.version='tutor/2'
  assert.equal(checkLesson(input).ok,false)
  assert.equal(checkLesson(undefined).ok,false)
})
test('Require real geometric motion and valid half-turns',()=>{
  const x=load('triangle')
  x.story.steps.find(s=>s.turn).turn.x+=1
  assert.equal(checkLesson(x).issue.code,'rotation')
  const y=load('cards')
  y.story.steps[1].visual=structuredClone(y.story.steps[0].visual)
  assert.equal(checkLesson(y).issue.code,'layout')
  assert.match(checkLesson(y).issue.hint,/缺少实质几何变化/)
})

test('Authoring accepts new topics and requests a targeted correction with the original intact',async()=>{
  const {draftLesson,authorSpec,authorPrompt}=await import('./index.mjs')
  const {problem,story}=load('triangle')
  assert.deepEqual(authorSpec().schema.oneOf.slice(0,2),['bars','draw'].map(l=>teachingSpec(l).schema))
  assert.ok(authorPrompt(problem).endsWith(JSON.stringify({problem})))
  const bad=structuredClone(story)
  bad.steps.at(-1).formula='\\badunknownformula'
  const result=await draftLesson(problem,async req=>{
    assert.equal(req.problem,problem)
    if(!req.issue)return bad
    assert.equal(req.issue.path,'steps['+(story.steps.length-1)+'].formula')
    assert.deepEqual(req.previous,bad)
    return JSON.stringify(story)
  })
  assert.equal(result.ok,true)
  assert.equal(result.attempts,2)
  assert.equal(result.answerCheck,'unverified')
  assert.deepEqual(result.lesson,{problem,story})
  assert.ok(renderLesson(result.lesson).html.includes('讲解草稿 · 答案待复核'))
})
test('Source changes and deferrals stop. Invalid output cannot loop or approve itself',async()=>{
  const {draftLesson}=await import('./index.mjs')
  const {problem,story}=load('cards')
  for(const value of [{problem:problem+'再买十张',story},{status:'review',hint:'缺少已知条件'}]){
    const result=await draftLesson(problem,()=>value)
    assert.equal(result.status,'review')
    assert.equal(result.attempts,1)
    assert.ok(!result.lesson)
  }
  for(const value of ['not json',{...story,answer:'999张'},{...story,answerCheck:'verified'}]){
    const result=await draftLesson(problem,()=>value,{maxRepairs:2})
    assert.equal(result.status,'repair')
    assert.equal(result.attempts,3)
    assert.ok(!result.lesson)
  }
  assert.equal((await draftLesson('',()=>{throw Error('should not call')})).attempts,0)
  await assert.rejects(draftLesson(problem,()=>story,{maxRepairs:4}),RangeError)
  await assert.rejects(draftLesson(problem,()=>{throw Error('offline')}),/offline/)
})
test('A single repair response lists multiple narrow labels',()=>{
  const x=load('cards')
  x.story.steps.forEach(s=>{for(const b of s.visual)b.label='这是一个特别特别长的条带名称'})
  const result=checkLesson(x)
  assert.equal(result.status,'repair')
  assert.match(result.issue.hint,/可用宽度.*可用宽度/)
})

test('Style discovery is stable and identifiers are unique',async()=>{
  const {listStyles}=await import('./index.mjs')
  const styles=listStyles(), ids=styles.map(s=>s.id)
  assert.ok(ids.includes('slate') && ids.includes('paper'))
  assert.equal(new Set(ids).size,ids.length)
  assert.deepEqual(listStyles(),styles)
})

test('Reject unknown or untrusted style identifiers before producing HTML',()=>{
  const lesson=load('cards')
  for(const style of ['unknown-style','constructor','__proto__','</script><script>alert(1)</script>','paper" onload="alert(1)']){
    for(const run of [checkLesson,renderLesson]){
      const result=run(lesson,{style})
      assert.equal(result.ok,false)
      assert.equal(result.status,'repair')
      assert.equal(result.issue.code,'style')
      assert.equal(result.issue.path,'style')
      assert.ok(!('html' in result))
    }
  }
})

function styledPayload(html){
  const scripts=[]
  let policy
  const visit=node=>{
    if(node.tagName==='script')scripts.push(node)
    if(node.tagName==='meta'){
      const attrs=Object.fromEntries(node.attrs.map(a=>[a.name,a.value]))
      if(attrs['http-equiv']==='Content-Security-Policy')policy=attrs.content
    }
    node.childNodes?.forEach(visit)
  }
  visit(parse(html))
  assert.equal(scripts.length,2)
  const [payload,viewer]=scripts
  assert.ok(payload.attrs.some(a=>a.name==='id' && a.value==='tutor-data'))
  assert.ok(payload.attrs.some(a=>a.name==='type' && a.value==='application/json'))
  assert.ok(!viewer.attrs.some(a=>a.name==='src'))
  const hash=createHash('sha256').update(viewer.childNodes[0].value).digest('base64')
  const directives=policy.split(';').map(s=>s.trim())
  assert.ok(directives.includes("default-src 'none'"))
  assert.ok(directives.includes("script-src 'sha256-"+hash+"'"))
  return JSON.parse(payload.childNodes[0].value)
}

for(const name of ['cards','triangle']){
  test(name+' keeps teaching data, verification and hashed script policy across styles',()=>{
    const lesson=load(name), before=structuredClone(lesson)
    const report=checkLesson(lesson)
    assert.equal(report.ok,true)
    const {html:defaultHtml}=renderLesson(lesson)
    const versions=['slate','paper'].map(style=>{
      const {html,...renderReport}=renderLesson(lesson,{style})
      assert.deepEqual(checkLesson(lesson,{style}),report)
      assert.deepEqual(renderReport,report)
      assert.deepEqual(lesson,before)
      return {html,payload:styledPayload(html)}
    })
    const [slate,paper]=versions
    assert.ok(defaultHtml===slate.html)
    assert.ok(slate.html!==paper.html)
    assert.deepEqual(slate.payload.data,paper.payload.data)
    assert.notDeepEqual(slate.payload.presentation,paper.payload.presentation)
  })
}

import {sampleUnits} from './src/src/unit-motion.mjs'
import {unitPlan} from './src/src/count-model.mjs'
import {parseSumDifference} from './src/answer-check.mjs'
const planFor=(options={style:'paper'})=>styledPayload(renderLesson(load('cards'),options).html).presentation.unitPlan

function verifyMotion(plan){
  const view=p=>sampleUnits(plan,p)
  const ids=Array.from({length:36},(_,i)=>i)
  for(let i=60;i<=plan.frames.length*60;i++){
    const {items,dx,height}=view(i/60)
    assert.deepEqual(items.filter(c=>!c.copy).map(c=>c.id).sort((a,b)=>a-b),ids)
    for(const [index,c] of items.entries()){
      assert.ok(c.left>=0 && c.left+dx<=500 && c.y>=0 && c.y+height<=304)
      for(const other of items.slice(index+1)){
        assert.ok(Math.abs(c.left-other.left)>=dx-Math.min(dx*.18,1.25)-.001 ||
          Math.abs(c.y-other.y)>=height-.001,'overlap at '+i/60)
      }
    }
  }
  const before=view(1.37)
  view(plan.frames.length); view(1)
  assert.deepEqual(view(1.37),before)
}

test('The cards example pairs directly and keeps the same eight extras through a single check',()=>{
  const plan=planFor()
  assert.deepEqual(plan.frames,['included','remainder','share','return','combine'])
  assert.deepEqual(load('cards').story.steps.map(s=>s.formula),['36','36−8=28','28÷2=14','14+8=22','22+14=36'])
  const view=p=>sampleUnits(plan,p)
  const extras=p=>view(p).items.filter(c=>c.orange).map(c=>c.id).sort((a,b)=>a-b)
  assert.equal(view(0).items.length,0)
  assert.ok(view(.5).items.length>1 && view(.5).items.length<36)
  assert.equal(extras(1).length,8)
  assert.equal(view(1).marks.find(m=>m.type==='brace').label,'36 张')
  for(const p of [1,2,3,4,5]){
    assert.equal(view(p).items.length,36)
    assert.deepEqual(extras(p),extras(1))
  }
  assert.equal(view(2).items.filter(c=>c.y===158).length,28)
  assert.equal(view(3).items.filter(c=>c.y===196).length,14)
  assert.equal(view(4).items.filter(c=>c.y===100).length,22)
  assert.equal(view(5).marks.find(m=>m.id==='whole').label,'36 张')
  for(const p of [1.17,3.7])assert.ok(new Set(view(p).items.filter(c=>c.orange).map(c=>c.y)).size>=3)
  verifyMotion(plan)
})

test('Optional trial animations keep the hypothetical copies separate from the real cards',()=>{
  const plan={facts:parseSumDifference(load('cards').problem),frames:[
    'inventory','split','tryMore','overcount','included','setAside',
    'remainder','share','ready','return','difference','combine'
  ]}
  const view=p=>sampleUnits(plan,p)
  const actual=p=>view(p).items.filter(c=>!c.copy)
  const extra=p=>actual(p).filter(c=>c.orange===1).map(c=>c.id).sort((a,b)=>a-b)
  assert.equal(view(0).items.length,0)
  assert.ok(actual(.5).length>1 && actual(.5).length<36)
  assert.equal(view(2).items.filter(c=>c.y===100).length,18)
  assert.equal(view(3).items.filter(c=>c.copy).length,8)
  assert.equal(view(4).marks.find(m=>m.type==='brace').label,'44 张')
  assert.equal(view(4).items.filter(c=>c.copy&&c.strike===1).length,8)
  assert.equal(view(5).marks.find(m=>m.type==='brace').label,'36 张')
  assert.equal(extra(5).length,8)
  for(const p of [6,7,8,9,10,11,12])assert.deepEqual(extra(p),extra(5))
  assert.equal(view(7).items.filter(c=>c.y===158).length,28)
  assert.equal(view(8).items.filter(c=>c.y===196).length,14)
  assert.equal(view(10).items.filter(c=>c.y===100).length,22)
  assert.equal(new Set(actual(12).map(c=>c.y)).size,1)
  assert.equal(view(12).marks.find(m=>m.id==='whole').label,'36 张')
  // Movement is staggered, not a rigid displacement of all eight units.
  for(const p of [5.3,9.7])assert.ok(new Set(actual(p).filter(c=>c.orange===1).map(c=>c.y)).size>=3)
  verifyMotion(plan)
})

test('Palette and motion override independently, explicit unsupported requests do not render',()=>{
  const plan=planFor()
  assert.deepEqual(planFor({style:'slate',animation:'units'}),plan)
  assert.equal(planFor({style:'paper',animation:'continuous'}),undefined)
  assert.equal(planFor({style:'slate'}),undefined)
  for(const [lesson,animation] of [[load('cards'),'injected'],[load('triangle'),'units']]){
    const report=renderLesson(lesson,{animation})
    assert.equal(report.issue.code,'animation')
    assert.equal(report.html,undefined)
    assert.deepEqual(report,checkLesson(lesson,{animation}))
  }
  const other=load('cards')
  other.story.steps[4].visual[0].label='另一组'
  const automatic=renderLesson(other,{style:'paper'})
  assert.ok(automatic.ok)
  assert.equal(styledPayload(automatic.html).presentation.animation,'continuous')
  assert.equal(renderLesson(other,{style:'paper',animation:'units'}).issue.code,'animation')
})

test('Counts use names, labels and quantities without relying on a step number or a bar id',()=>{
  const facts=parseSumDifference('甲和乙共有21本书，甲比乙少3本书，两人各有多少本书？')
  assert.equal(facts.more,'乙')
  const frame=[
    {row:3,start:0,length:21,label:'21 本'}, {row:2,start:0,length:9,label:'甲 ?'},
    {row:1,start:9,length:3,label:'3本'}, {row:1,start:0,length:9,label:'乙？'}
  ]
  const classify=(visual,input)=>unitPlan([{visual}],input)
  assert.deepEqual(classify(frame,facts),{facts,frames:['included']})
  for(const change of [x=>x[0].length++,x=>x[1].start++,x=>x[2].label='4 本',x=>delete x[2].label,
    x=>x[3].label='甲 ?',x=>x[2].start++,x=>x.pop()]){
    const other=structuredClone(frame)
    change(other)
    assert.equal(classify(other,facts),null)
  }
  assert.equal(classify(frame,null),null)
  assert.equal(classify(frame,{...facts,unit:'元'}),null)
  assert.equal(classify(frame,{...facts,larger:80}),null)
})
