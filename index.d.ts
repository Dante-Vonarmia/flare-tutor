export type Layout = 'bars' | 'draw'
export type StyleId = 'slate' | 'paper'
export interface LessonStyle {
  id: StyleId
  animation: AnimationId
  name: string
  description: string
  version: number
}
export type AnimationId = 'units' | 'continuous'
export interface RenderOptions {
  style?:StyleId
  animation?:AnimationId
}
export function listStyles(): LessonStyle[]
export interface Bar {
  id: string
  row: 1 | 2 | 3
  start: number
  length: number
  label: string
  hot: boolean
}
export interface Drawing {
  id: string
  kind: 'point' | 'line' | 'arrow' | 'box' | 'circle' | 'label' | 'erase'
  x: number
  y: number
  x2: number
  y2: number
  text: string
  hot: boolean
}
interface Sentence {
  role: 'observe' | 'choose' | 'derive' | 'check'
  cue: string
  reason: string
  action: string
  formula: string
}
export type BarStep = Sentence & { visual: Bar[] }
export type DrawStep = Sentence & {
  visual: Drawing[]
  turn?: {x: number, y: number, ids: string[]}
}
export type Story = { version:'tutor/1', title:string, answer:string } & (
  {layout:'bars', material?:'rope', steps:BarStep[]} | {layout:'draw', steps:DrawStep[]}
)
export interface Lesson {problem:string, story:Story}
export interface Spec {
  version:'tutor/1'
  prose:'math'
  stepText:'sentence'
  system:string
  schema:Record<string, unknown>
}
export interface Candidate {
  ok:true
  status:'candidate'
  version:'tutor/1'
  audit: {kind:'constructionPlan', steps:number, frames:number}
  arithmetic:number
  answerCheck:'verified'|'unverified'
}
export interface Repair {
  ok:false
  status:'repair'
  issue:{code:string, path:string, step:number|null, hint:string}
}
export function teachingSpec(layout?:Layout): Spec
export interface Review {ok:false, status:'review', issue:Repair['issue']}
export interface ModelRequest extends Spec {
  problem:string
  previous?:unknown
  issue?:Repair['issue']
}
export function authorSpec(layout?:Layout|'auto'):Spec
export function authorPrompt(problem?:string):string
export function draftLesson(problem:string, provider:(request:ModelRequest)=>unknown|Promise<unknown>,
  options?:{maxRepairs?:0|1|2}):Promise<((Candidate & {lesson:Lesson})|Repair|Review) & {attempts:number}>
export function checkLesson(lesson:unknown, options?:RenderOptions): Candidate | Repair
export function renderLesson(lesson:unknown, options?:RenderOptions): (Candidate & {html:string}) | Repair
