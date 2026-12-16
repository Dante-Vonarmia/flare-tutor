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
