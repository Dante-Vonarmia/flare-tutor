import {discrete} from '../src/src/count-model.mjs'
import {parseSumDifference} from '../src/answer-check.mjs'
import {parseDiscount} from '../src/discount-check.mjs'
import {generate,authorPrompt,examples,listStyles,storyText} from './demo-engine.mjs'

const byId=id=>document.getElementById(id)
const form=byId('composer'), question=byId('question'), answer=byId('reference')
const ai=byId('ai'), draft=byId('draft'), prompt=byId('prompt')
const reader=byId('reader'), lesson=byId('lesson'), error=byId('error')
const presets=listStyles()
let urls=[],lastFocus
const tabs=[...form.querySelectorAll('[role="tab"]')]
const panel=byId('source-panel'), listing=byId('listing'), copy=byId('copy')
let activeTab=tabs[0],copyRequest=0
const clear=()=>{
  copyRequest++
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
// Only tokenize the serializer's JSON. Text nodes keep pasted content inert.
function highlight(text){
  const parts=text.split(/("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null)/g)
  const fragment=document.createDocumentFragment()
  parts.forEach((part,i)=>{
    if(i%2===0){fragment.append(part);return}
    const token=document.createElement('span')
    token.className=parts[i+1].startsWith(':')?'key':part.startsWith('"')?'string':'value'
    token.textContent=part
    fragment.append(token)
  })
  prompt.replaceChildren(fragment)
}
function present(name,label,text){
  byId('source-name').textContent=name
  byId('copy-label').textContent=label
  copy.hidden=!label
  prompt.textContent=text
  prompt.scrollTop=0
}
function refreshSource(){
  clear()
  if(activeTab===tabs[0])return
  const problem=question.value.trim()
  if(!problem)return present('原题为空','','请先在「原题」中输入题目。')
  if(activeTab.id==='prompt-tab'){
    return present('分镜规范与原题','复制提示词',authorPrompt(problem))
  }
  const reply=ai.open && draft.value.trim() ? draft.value : null
  let result
  try{
    result=storyText(problem,reply)
  }catch{
    return present('暂无可用分镜','','请检查原题和分镜内容。')
  }
  if(!result.ok)return present('暂无可用分镜','',result.issue.hint)
  present(reply===null?'本地示例':'导入的分镜','复制 JSON','')
  highlight(result.text)
}
function selectTab(tab){
  activeTab=tab
  tabs.forEach(item=>{
    item.setAttribute('aria-selected',String(item===tab))
    item.tabIndex=item===tab?0:-1
  })
  panel.setAttribute('aria-labelledby',tab.id)
  question.hidden=tab.id!=='problem-tab'
  listing.hidden=!question.hidden
  refreshSource()
}
function moveTab(event){
  const index=tabs.indexOf(event.target)
  const next={ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:tabs.length-1}[event.key]
  if(next===undefined)return
  event.preventDefault()
  const tab=tabs.at(next%tabs.length)
  selectTab(tab)
  tab.focus()
}
tabs.forEach(tab=>tab.addEventListener('click',()=>selectTab(tab)))
form.querySelector('[role="tablist"]').addEventListener('keydown',moveTab)
question.addEventListener('invalid',()=>selectTab(tabs[0]))
function resetSource(){
  updateLabels()
  answer.value=''
  refreshSource()
}
question.addEventListener('input',resetSource)
answer.addEventListener('input',clear)
draft.addEventListener('input',refreshSource)
ai.addEventListener('toggle',()=>{
  refreshSource()
  byId('make').textContent=ai.open?'用分镜生成图解':'生成图解'
})
function chooseExample(id){
  question.value=examples[id]
  ai.open=false
  draft.value=''
  resetSource()
  form.elements.styleId.value=id==='triangle'?'slate':'paper'
  if(activeTab===tabs[0])question.focus()
}
form.querySelectorAll('[data-example]').forEach(button=>{
  button.onclick=()=>chooseExample(button.dataset.example)
})
if(!question.value)question.value=examples.cards
updateLabels()
copy.onclick=async()=>{
  clear()
  const request=copyRequest
  const text=prompt.textContent
  try{
    await navigator.clipboard.writeText(text)
    if(request===copyRequest)byId('copied').textContent=
      activeTab.id==='json-tab'?'已复制分镜 JSON。':'已复制提示词，请粘贴给你的 AI。'
  }catch{
    if(request!==copyRequest)return
    prompt.focus()
    const range=document.createRange()
    range.selectNodeContents(prompt)
    const selection=window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    byId('copied').textContent='已全选，请手动复制。'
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
  if(!problem){selectTab(tabs[0]);error.textContent='请先填写原题。';question.focus();return}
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
