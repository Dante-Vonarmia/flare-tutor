// Render the actual viewer components for the site cover and author reference.
// These files contain no application script or student controls.
import React from 'react'
import server from 'react-dom/server.js'
import {readFileSync, writeFileSync} from 'node:fs'
import {renderLesson,listStyles} from '../index.mjs'
import {lessonStyle} from '../src/src/lesson-styles.mjs'
import Diagram from '../src/src/diagram.jsx'
import CountBoard from '../src/src/count-board.jsx'

const example=JSON.parse(readFileSync('examples/cards.json','utf8'))
const styles=listStyles().map(s=>lessonStyle(s.id))
function compile(style){
  const result=renderLesson(example,{style:style.id})
  if(!result.ok)throw Error(result.issue.hint)
  return JSON.parse(result.html.match(/<script id="tutor-data" type="application\/json">([\s\S]+?)<\/script>/)[1])
}
const lessons=new Map(styles.map(style=>[style.id,compile(style)]))
const frame=lessons.get('paper').presentation.unitPlan?.frames.indexOf('included')
if(!(frame>=0))throw Error('The example needs a verified count model')
const font='Georgia, Songti SC, Noto Serif CJK SC, serif'
function Preview({style:s}){
  const {data,presentation}=lessons.get(s.id)
  const {scene,title}=data.questions[0]
  const plan=presentation.unitPlan
  const theme={colors:{lightText:s.ink,darkBackground:s.board}}
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 304" width="500" height="304"
    fontFamily={font} role="img" aria-label={example.problem}>
    <rect width="500" height="304" rx="5" fill={s.board}/>
    {s.dots && <g>
      <defs><pattern id={'grid-'+s.id} width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="8" cy="8" r="1" fill={s.dots}/>
      </pattern></defs>
      <rect width="500" height="304" rx="5" fill={'url(#grid-'+s.id+')'}/>
    </g>}
    {plan?<CountBoard plan={plan} p={frame+1} style={s} title={title}/>:
      <Diagram scene={scene} p={frame+1} title={title} theme={theme} palette={s}
        mint={s.accent} solid={s.bars==='solid'}/>}
  </svg>
}
const save=(name,component)=>writeFileSync(name,server.renderToStaticMarkup(component)
  .replaceAll('width="100%" height="100%"','width="500" height="304"')+'\n')
save('docs/cards.svg',<Preview style={lessonStyle('paper')}/>)
const width=styles.length*524+24
save('artifacts/styles.svg',<svg xmlns="http://www.w3.org/2000/svg" viewBox={'0 0 '+width+' 397'}
  width={width} height="397" fontFamily={font} role="img" aria-label="同一道题的讲解风格对照">
  <rect width={width} height="397" fill="#faf9f5"/>
  {[...styles].reverse().map((s,i)=><g key={s.id} transform={'translate('+(24+i*524)+',24)'}>
    <Preview style={s}/>
    <text x="1" y="346" fontSize="23" fontWeight="600" fill="#202624">{s.name}</text>
    <text x="498" y="346" fontSize="19" textAnchor="end" fill="#49645b">{s.id+' · v'+s.version}</text>
  </g>)}
</svg>)
