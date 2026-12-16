import {discrete} from '../src/src/count-model.mjs'
import {parseSumDifference} from '../src/answer-check.mjs'
import {parseDiscount} from '../src/discount-check.mjs'
import {generate,authorPrompt,examples,listStyles} from './demo-engine.mjs'

const byId=id=>document.getElementById(id)
const form=byId('composer'), question=byId('question'), answer=byId('reference')
const ai=byId('ai'), draft=byId('draft'), prompt=byId('prompt')
const reader=byId('reader'), lesson=byId('lesson'), error=byId('error')
const presets=listStyles()
let urls=[],lastFocus
const clear=()=>{
  prompt.hidden=true
  prompt.value=''
  error.textContent=''
  byId('copied').textContent=''
}
function updateLabels(){
  const text=question.value.trim()
  const discount=parseDiscount(text)
  const triangle=text===examples.triangle
  const cards=parseSumDifference(text)
  byId('check').hidden=!discount&&!cards
  answer.placeholder=discount?'实付 78 元，省下 42 元。':'小林有 22 张，小悦有 14 张。'
  const [paper,slate]=form.querySelectorAll('.choices small')
  const layout=triangle?'旋转拼合':discount||cards?'比例分段':'按分镜绘制'
  paper.textContent=discrete(cards)?'逐个分组':layout
  slate.textContent=cards?'连续线段':layout
  form.classList.toggle('geometry',triangle)
}
function resetSource(){
  updateLabels()
  answer.value=''
  clear()
}
question.addEventListener('input',resetSource)
answer.addEventListener('input',clear)
draft.addEventListener('input',clear)
ai.addEventListener('toggle',()=>{
  clear()
  byId('make').textContent=ai.open?'用分镜生成图解':'生成图解'
})
function chooseExample(id){
  question.value=examples[id]
  ai.open=false
  draft.value=''
  resetSource()
  form.elements.styleId.value=id==='triangle'?'slate':'paper'
  question.focus()
}
for(const button of form.querySelectorAll('[data-example]')){
  button.onclick=()=>chooseExample(button.dataset.example)
}
if(!question.value)question.value=examples.cards
updateLabels()
byId('copy').onclick=async()=>{
  clear()
  const original=question.value.trim()
  if(!original){error.textContent='请先填写原题。';question.focus();return}
  const text=authorPrompt(original)
  try{
    await navigator.clipboard.writeText(text)
    if(question.value.trim()===original)byId('copied').textContent='已复制，请粘贴给你的 AI。'
  }catch{
    if(question.value.trim()!==original)return
    prompt.hidden=false
    prompt.value=text
    prompt.select()
    byId('copied').textContent='请手动复制下方已选中的内容。'
  }
}

function file(id,content,type,name){
  const url=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}))
  urls.push(url)
  const link=byId(id)
  link.href=url
  link.download=name
}
function closeReader(){
  if(reader.hidden)return
  reader.hidden=true
  document.body.classList.remove('reading')
  lesson.removeAttribute('srcdoc')
  byId('home').removeAttribute('inert')
  lastFocus?.focus({preventScroll:true})
  urls.forEach(url=>URL.revokeObjectURL(url))
  urls=[]
}
byId('back').onclick=()=>history.back()
window.addEventListener('popstate',closeReader)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!reader.hidden)history.back()
})
form.addEventListener('submit',event=>{
  event.preventDefault()
  clear()
  if(!reader.hidden)return
  const problem=question.value.trim()
  if(!problem){error.textContent='请先填写原题。';question.focus();return}
  if(ai.open&&!draft.value.trim()){
    error.textContent='请粘贴 AI 返回的分镜，或收起「使用自己的 AI」试用本地模板。'
    draft.focus()
    return
  }
  const style=form.elements.styleId.value
  const preset=presets.find(entry=>entry.id===style)
  let data
  try{
    data=generate(problem,ai.open?draft.value:null,{style,reference:answer.value.trim()})
  }catch{
    error.textContent='这份内容无法生成图解，请检查题目和分镜。'
    return
  }
  if(!data.ok){error.textContent=data.issue.hint;return}
  file('save-page',data.html,'text/html','FLARE-Tutor-'+preset.name+'.html')
  file('save-json',JSON.stringify(data.lesson,null,2)+'\n','application/json','FLARE-Tutor.json')
  byId('review').textContent=data.answerCheck==='verified'?'已核对最终答案，请复核推导和图示。':'讲解草稿，请复核答案和推导。'
  lastFocus=document.activeElement
  // Keep the source and the generated content out of the URL and browser storage.
  history.pushState(null,'','#preview')
  byId('home').setAttribute('inert','')
  document.body.classList.add('reading')
  reader.hidden=false
  lesson.srcdoc=data.html
  byId('back').focus({preventScroll:true})
})
byId('make').disabled=false
