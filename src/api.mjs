import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {renderWith} from './render.mjs'
export {checkLesson} from './render.mjs'
export {teachingSpec} from './teaching-spec.mjs'
export {authorSpec,authorPrompt,draftLesson} from './authoring.mjs'

function asset(name){return readFileSync(new URL(name,import.meta.url),'utf8')}
let template
function assets(){
  if(template)return template
  const js=asset('./viewer.js').replace(/<\/script/gi,'<\\/script').replace(/\r\n?/g,'\n')
  const hash=createHash('sha256').update(js).digest('base64')
  const csp="default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'"
  const notices=asset('./LICENSE')+'\n'+asset('./THIRD_PARTY.txt')
  return template={js,csp,css:asset('./viewer.css'),notices:notices.replaceAll('--','- -')}
}

export function renderLesson(input){
  return renderWith(input,assets)
}
