/** @jsx jsx */
import React from "react"
import { jsx, Styled, useThemeUI } from "theme-ui"
import Wave from "./wave/wave"
import BarScroller from "./wave/bar-scroller"
import "katex/dist/katex.css"
import "./lesson-type.css"
import Diagram from "./diagram"
import RopeBoard from "./rope-board"
import Formula from "./formula"

import {lessonStyle,boardTexture} from "./lesson-styles.mjs"
import CountBoard from "./count-board"


// Wave owns scroll, focus threshold, sticky layout and both springs.
// Only the contents of its left column change for a non-code lesson.
function Paragraphs({ lines }) {
  return lines.map((parts, i) => (
    <Styled.p key={i}>
      {parts.map((p,j) => typeof p === "string" ? p :
        <span key={j} dangerouslySetInnerHTML={{__html:p.html}} />)}
    </Styled.p>
  ))
}

// Wave selects a paragraph. The drawing follows that target through the
// construction, in either direction. Off-screen questions don't animate.
function useConstruction(ref,currentStep,count,kind) {
  const [p,setP]=React.useState(0)
  const cursor=React.useRef(0)
  const step=React.useRef(currentStep)
  step.current=currentStep
  const recalc=React.useRef(null)
  React.useLayoutEffect(()=>{
    const node=ref.current.closest("section")
    const scroller=node.querySelector(".scroller")
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)")
    let frame=0, target=-1
    const put=x=>{cursor.current=x;setP(x)}
    const update=()=>{
      const r=scroller.firstElementChild.getBoundingClientRect()
      const h=window.innerHeight
      const wide=window.matchMedia("(min-width: 1000px)").matches
      const below=r.top>h*(wide ? .55 : .73)
      const far=node.getBoundingClientRect().bottom<0
      const to=below?0:far?count:step.current+1
      if(target===to)return
      target=to
      cancelAnimationFrame(frame)
      if(far||r.top>h||reduced.matches){put(to);return}
      let from=cursor.current
      if(Math.abs(to-from)>2.1)from=to-Math.sign(to-from)
      if(to===from)return
      const duration=(kind==="units"?1900:kind==="rope"?1850:kind==="median"&&to===1?2200:1450)*Math.min(1.25,Math.max(.35,Math.abs(to-from)))
      const start=performance.now()
      const advance=now=>{
        const u=Math.max(0,Math.min(1,(now-start)/duration))
        put(u===1?to:from+(to-from)*u)
        if(u<1)frame=requestAnimationFrame(advance)
      }
      frame=requestAnimationFrame(advance)
    }
    recalc.current=update
    update()
    document.addEventListener("scroll",update,{passive:true})
    window.addEventListener("resize",update)
    return ()=>{
      cancelAnimationFrame(frame)
      document.removeEventListener("scroll",update)
      window.removeEventListener("resize",update)
    }
  },[count,kind,ref])
  React.useLayoutEffect(()=>recalc.current?.(),[currentStep])
  return p
}

const Surface=React.memo(function Surface({steps,currentStep,variant}) {
  const container=React.useRef(null)
  const { theme }=useThemeUI()
  const {scene,title,rope,presentation}=steps[0]
  const board=lessonStyle(presentation?.id)
  const texture=boardTexture(board)
  const units=presentation?.unitPlan
  const p=useConstruction(container,currentStep,steps.length,units?"units":rope?"rope":scene?.kind)
  // Resolve the container before adding responsive colours. A second
  // media query on a theme-ui variant can drop its desktop dimensions.
  return <div ref={container} sx={{...theme.styles.waves[variant].StickerContainer,
    bg:["darkBackground","transparent"],color:"lightText",
    ...(texture.backgroundImage?{backgroundImage:[texture.backgroundImage,"none"],backgroundSize:texture.backgroundSize}:{})}}>
    <div sx={{variant:"styles.waves."+variant+".Sticker",overflow:"hidden"}}>
      {scene&&<div style={{height:rope?"70%":"62%",position:"relative"}}>
        {rope?<RopeBoard plan={rope} p={p} title={title} palette={board}/>:
          units?<CountBoard plan={units} p={p} style={board} title={title}/>:
          <Diagram scene={scene} p={p} mint={board.accent} theme={theme} title={title}
            palette={board} solid={presentation?.bars && board.bars==="solid"}/>}
      </div>}
      <div style={{height:rope?"30%":scene?"38%":"100%"}}>
        <Formula steps={steps} p={p} mint={board.formula} ink={board.ink}/>
      </div>
    </div>
  </div>
})
function Board({steps,currentStep,variant}) {
  return <Surface steps={steps} currentStep={currentStep} variant={variant}/>
}

function Section({ q, single, last, presentation }) {
  const columns=()=>{
    const boards=q.steps.map(step=>({...step,presentation,scene:q.scene,rope:q.rope,title:q.title}))
    const prose=q.steps.map(({text},i)=>(
      <div key={i}>
        {i===0 && <React.Fragment>
          {!single && <Styled.h3>{q.methodTitle||('第 '+q.number+' 题　'+q.title)}</Styled.h3>}
          <Paragraphs lines={q.problem}/>
        </React.Fragment>}
        <Paragraphs lines={text}/>
        {i===q.steps.length-1 && <Paragraphs lines={q.answer}/>}
      </div>
    ))
    return [boards,prose]
  }
  // Keep the title above the viewport when centering the first 400px step.
  // Leave enough space for the last step to reach the focus threshold.
  return <section id={"q"+q.number} sx={{
    paddingTop:single?[0,"max(0px, calc(50vh - 280px))"]:0,
    paddingBottom:last?["max(0px, calc(30vh - 350px))","max(0px, calc(50vh - 350px))"]:0
  }}>
    <Wave columnComponents={[Board,BarScroller]} childrenToStepColumns={columns}/>
  </section>
}

export default function Lesson({questions,intro,presentation}) {
  React.useEffect(()=>{
    // The final section can be shorter than the viewport. Recompute after fonts load.
    // A preview or a saved file has no gallery link to supply its first step.
    const openLesson=questions.length===1 &&
      (location.href==="about:srcdoc" || location.protocol==="file:")
    const sync=()=>{
      const anchor=location.hash || (openLesson ? "#q1-s1" : "")
      const match=/^#(q\d+)(?:-s([1-9]\d*))?$/.exec(anchor)
      if (match) {
        const section=document.getElementById(match[1])
        if (section) {
          const stop=match[2]&&section.querySelector('.scroller')?.children[Number(match[2])-1]
          const target=(stop||section).getBoundingClientRect()
          const top=target.top+window.scrollY
          const wide=window.matchMedia("(min-width: 1000px)").matches
          const offset=stop ? window.innerHeight*(wide ? .5 : .7)-target.height/2
            : wide?Math.max(0,window.innerHeight/2-350):0
          window.scrollTo(0,top-offset)
        }
      }
      window.requestAnimationFrame(()=>document.dispatchEvent(new Event("scroll")))
    }
    document.fonts.ready.then(sync)
    window.addEventListener("hashchange",sync)
    return ()=>window.removeEventListener("hashchange",sync)
  },[])
  return <React.Fragment>
    <Paragraphs lines={intro}/>
    {questions.map((q,i)=><Section key={q.number} q={q} presentation={presentation} single={questions.length===1} last={i===questions.length-1}/>)}
  </React.Fragment>
}
