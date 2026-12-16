import {discrete} from '../src/src/count-model.mjs'
import {parseSumDifference} from '../src/answer-check.mjs'
import {parseDiscount} from '../src/discount-check.mjs'
import {generate,authorPrompt,examples,listStyles,storyText} from './demo-engine.mjs'

const byId=id=>document.getElementById(id)
const form=byId('composer'), question=byId('question'), answer=byId('reference')
const draft=byId('draft'), prompt=byId('prompt')
const editor=byId('story-editor'), colors=byId('colors')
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
// The textarea owns edits. Viewing a template alone never changes the generation mode.
function currentDraft(){
  return draft.value===draft.defaultValue ? null : draft.value
}
function syncScroll(){
  colors.scrollTop=draft.scrollTop
  colors.scrollLeft=draft.scrollLeft
}
// Use text nodes even for unfinished JSON. Bound highlighting work on large pastes.
function highlight(text){
  if(text.length>64000){
    colors.textContent=text
    return
  }
  const parts=text.split(/("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null)/g)
  const fragment=document.createDocumentFragment()
  parts.forEach((part,i)=>{
    if(i%2===0){fragment.append(part);return}
    const token=document.createElement('span')
    token.className=parts[i+1].startsWith(':')?'key':part.startsWith('"')?'string':'value'
    token.textContent=part
    fragment.append(token)
  })
  if(text.endsWith('\n'))fragment.append(' ')
  colors.replaceChildren(fragment)
}
function present(name,label,text){
  byId('source-name').textContent=name
  byId('copy-label').textContent=label
  copy.hidden=!label
  copy.disabled=false
  prompt.textContent=text
  prompt.scrollTop=0
}
function refreshSource(){
  clear()
  if(activeTab===tabs[0])return
  editor.hidden=true
  prompt.hidden=false
  const problem=question.value.trim()
  if(!problem)return present('原题为空','','请先在「原题」中输入题目。')
  if(activeTab.id==='prompt-tab'){
    return present('分镜规范与原题','复制提示词',authorPrompt(problem))
  }
  if(currentDraft()===null){
    try{
      const result=storyText(problem)
      draft.defaultValue=result.ok?result.text:''
      draft.value=draft.defaultValue
    }catch{
      return present('暂无可用分镜','','请检查原题。')
    }
  }
  present('编辑或粘贴分镜','复制 JSON','')
  prompt.hidden=true
  editor.hidden=false
  refreshDraft()
}
function refreshDraft(){
  copy.disabled=!draft.value.trim()
  highlight(draft.value)
  syncScroll()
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
  draft.defaultValue=''
  draft.value=''
  refreshSource()
}
question.addEventListener('input',resetSource)
answer.addEventListener('input',clear)
draft.addEventListener('input',()=>{
  clear()
  refreshDraft()
})
draft.addEventListener('scroll',syncScroll)
function chooseExample(id){
  question.value=examples[id]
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
  const text=activeTab.id==='json-tab'?draft.value:prompt.textContent
  try{
    await navigator.clipboard.writeText(text)
    if(request===copyRequest)byId('copied').textContent=
      activeTab.id==='json-tab'?'已复制分镜 JSON。':'已复制提示词，请粘贴给你的 AI。'
  }catch{
    if(request!==copyRequest)return
    if(activeTab.id==='json-tab'){
      draft.focus()
      draft.select()
    }else{
      prompt.focus()
      const range=document.createRange()
      range.selectNodeContents(prompt)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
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
  const reply=currentDraft()
  const style=form.elements.styleId.value
  const preset=presets.find(entry=>entry.id===style)
  let data
  try{
    data=generate(problem,reply,{style,reference:answer.value.trim()})
  }catch{
    error.textContent='这份内容无法生成图解，请检查题目和分镜。'
    return
  }
  if(!data.ok){
    if(reply!==null && data.issue.code!=='reference'){
      selectTab(byId('json-tab'))
      draft.focus()
    }
    error.textContent=data.issue.hint
    return
  }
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
