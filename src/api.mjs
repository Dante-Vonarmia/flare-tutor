import {loadViewerAssets} from './viewer-assets.mjs'
import {renderWith} from './render.mjs'
export {checkLesson,listStyles} from './render.mjs'
export {teachingSpec} from './teaching-spec.mjs'
export {authorSpec,authorPrompt,draftLesson} from './authoring.mjs'

let template
const assets=()=>template??=loadViewerAssets(import.meta.url)

export function renderLesson(input,options={}){
  return renderWith(input,assets,options)
}
