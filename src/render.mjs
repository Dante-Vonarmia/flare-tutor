import {inspectStory} from './storyboard-core.mjs'
import {prepareLessonData} from './lesson.mjs'
import {lessonStyle,listStyles} from './src/lesson-styles.mjs'
import {parseSumDifference} from './answer-check.mjs'
import {unitPlan} from './src/count-model.mjs'
export {listStyles}

function inspect(input,options) {
  if(!lessonStyle(options?.style))return {ok:false,status:'repair',issue:{
    code:'style',path:'style',step:null,hint:'未知风格，请选择 '+listStyles().map(s=>s.id).join('、')
  }}
  const requested=options?.animation
  const unsupported=hint=>({ok:false,status:'repair',issue:{code:'animation',path:'animation',step:null,hint}})
  if(requested!==undefined && !['continuous','units'].includes(requested))
    return unsupported('动画方式仅支持 units 或 continuous。')
  const result=inspectStory(input?.problem,input?.story)
  if(!result.ok)return result
  const style=lessonStyle(options?.style)
  const bars=input.story.layout==='bars' && !input.story.material
  const presentation={id:style.id,version:style.version,bars,animation:'continuous'}
  if((requested??style.animation)==='units'){
    const facts=bars && result.answerCheck==='verified' && parseSumDifference(input.problem)
    const plan=facts && unitPlan(input.story.steps,facts)
    if(plan){
      presentation.animation='units'
      presentation.unitPlan=plan
    }else if(requested==='units'){
      return unsupported('这份分镜无法逐个计数。仅支持已验证且各步数量关系明确的小整数和差题。可选 continuous 保留原图。')
    }
  }
  return {...result,presentation}
}
export function checkLesson(input,options={}){
  const {doc,presentation,...report}=inspect(input,options)
  return report
}

export function renderWith(input,assets,options={}){
  const {doc,presentation,...report}=inspect(input,options)
  if(!report.ok)return report
  const lesson=prepareLessonData(doc)
  const {id,version,animation}=presentation
  lesson.presentation=presentation
  if(report.answerCheck==='unverified')lesson.post.author='讲解草稿 · 答案待复核'
  const title=lesson.post.title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  // Keep model output as inert JSON. Only the fixed, hashed viewer can execute.
  const json=JSON.stringify(lesson).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
  const {js,csp,css,notices}=assets()
  const html=[
    '<!doctype html><html lang="zh-CN" data-tutor-style="'+id+'" data-style-version="'+version+'" data-animation="'+animation+'"><head><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="'+csp+'">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>'+title+'</title>',
    '<!--\n'+notices+'\n-->',
    '<style>'+css+'</style></head><body><div id="root"></div>',
    '<script id="tutor-data" type="application/json">'+json+'</script>',
    '<script>'+js+'</script></body></html>'
  ].join('\n')
  return {...report,html}
}
