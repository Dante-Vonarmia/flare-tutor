import katex from 'katex'
import {sceneFor} from './motion.mjs'

const objectTypes = {
  point:['x','y'], label:['x','y'], line:['x1','y1','x2','y2'], ellipse:['cx','cy','rx','ry']
}
function formula(value,displayMode=false) {
  if(typeof value!=='string'||!value.trim()||value.length>1000) throw Error('板书不能为空或过长')
  return katex.renderToString(value,{
    displayMode, throwOnError:true, strict:'error', trust:false, maxExpand:200, maxSize:10
  })
}
function rich(text) {
  if(typeof text!=='string'||!text.trim()) throw Error('缺少题目、讲解或答案')
  return text.split('\n').filter(Boolean).map(line=>{
    const parts=line.split('$')
    if(!(parts.length%2)) throw Error('行内公式的 $ 未配对')
    return parts.map((s,i)=>i%2 ? {html:formula(s)} : s)
  })
}
function checkFigure(shapes=[],steps) {
  if(!Array.isArray(shapes)||shapes.length>200) throw Error('无效的示意图')
  for(const shape of shapes) {
    if (!Object.hasOwn(objectTypes,shape.kind) ||
        !objectTypes[shape.kind].every(k=>Number.isFinite(shape[k])) ||
        (shape.kind==='label' && typeof shape.text!=='string'))
      throw Error('几何图元无效')
    const start=shape.from??1, end=shape.to??steps
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>steps)
      throw Error('图形出现的步骤超出讲解范围')
    for(const k of objectTypes[shape.kind]) {
      if(shape[k]<0 || shape[k]>(k.includes('x')?360:156)) throw Error('请将图形限制于 360×156 的坐标范围')
    }
    if(shape.kind==='ellipse'&&(shape.rx<=0||shape.ry<=0||shape.cx-shape.rx<0||shape.cy-shape.ry<0||shape.cx+shape.rx>360||shape.cy+shape.ry>156))
      throw Error('圆或椭圆超出板书范围')
  }
  return shapes
}

// The input is data. Only KaTeX's own output is inserted as HTML.
export function prepareLessonData(lesson) {
  if(typeof lesson.title!=='string'||!lesson.title.trim()||!Array.isArray(lesson.questions)||!lesson.questions.length)
    throw Error('缺少标题或题目')
  const questions=lesson.questions.map((q,i)=>{
    try {
      if(!Array.isArray(q.steps)||q.steps.length<2) throw Error('至少需要两步')
      const steps=q.steps.map(({add,text,reset,narration})=>{
        if(!Array.isArray(add)||!add.length||add.length>2) throw Error('每步新增一至两行')
        if(narration && (typeof narration.text!=='string'||!narration.text.trim()||narration.text.length>1000||
          (narration.audio!==undefined&&(typeof narration.audio!=='string'||narration.audio.length>1048576||
            !/^data:audio\/(?:mpeg|mp4);base64,[A-Za-z0-9+/]+={0,2}$/.test(narration.audio)))))
          throw Error('无效的旁白文本或音频')
        return {text:rich(text),add:add.map(s=>formula(s,true)),reset:reset===true,
          ...(narration?{narration:{text:narration.text,audio:narration.audio}}:{})}
      })
      return {number:q.number||i+1,title:String(q.title),methodTitle:q.methodTitle?String(q.methodTitle):undefined,problem:rich(q.problem),
        answer:rich(q.answer),steps,scene:sceneFor(q,checkFigure(q.figure,steps.length)),...(q.rope?{rope:q.rope}:{})}
    } catch (e) { throw Error('第 '+(i+1)+' 题，'+e.message) }
  })
  const post={title:lesson.title,author:String(lesson.author||''),date:lesson.date?
    new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(new Date(lesson.date)):''}
  const data={questions,intro:lesson.intro?rich(lesson.intro):[]}
  return {post,data}
}

export function prepareLesson(lesson) {
  const {post,data}=prepareLessonData(lesson)
  return {
    title:post.title,
    contents:'import React from "react"\nimport Lesson from "./src/lesson.jsx"\n' +
      'export const post = '+JSON.stringify(post)+'\nconst data = '+JSON.stringify(data)+
      '\nexport default function Body(){return <Lesson {...data}/>}'
  }
}
