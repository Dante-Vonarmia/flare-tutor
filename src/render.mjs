import {inspectStory} from './storyboard-core.mjs'
import {prepareLessonData} from './lesson.mjs'
export function checkLesson(input){
  const {doc,...report}=inspectStory(input?.problem,input?.story)
  return report
}

export function renderWith(input,assets){
  const {doc,...report}=inspectStory(input?.problem,input?.story)
  if(!report.ok)return report
  const lesson=prepareLessonData(doc)
  if(report.answerCheck==='unverified')lesson.post.author='讲解草稿 · 答案待复核'
  const title=lesson.post.title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  // Keep model output as inert JSON. Only the fixed, hashed viewer can execute.
  const json=JSON.stringify(lesson).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
  const {js,csp,css,notices}=assets()
  const html=[
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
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
