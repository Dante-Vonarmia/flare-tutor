import test from 'node:test'
import assert from 'node:assert/strict'
import {examples,generate,authorPrompt,listStyles} from './demo-engine.mjs'
import {sampleUnits} from '../src/src/unit-motion.mjs'

// The Pages bundle injects the fixed viewer at build time.
globalThis.__VIEWER__={js:'',css:'',csp:'',notices:''}
const paper={style:'paper'}
const variant='小林和小悦一共有 52 张卡片。小林比小悦多 12 张。两人各有多少张卡片？'
const data=html=>JSON.parse(html.match(/<script id="tutor-data" type="application\/json">(.+)<\/script>/)[1])

test('both public examples retain their original storyboard and review status',()=>{
  assert.deepEqual(listStyles().map(s=>s.id).sort(),['paper','slate'])
  assert.ok(authorPrompt(variant).includes(variant))
  const cards=generate(examples.cards,null,paper)
  assert.equal(cards.answerCheck,'verified')
  assert.match(cards.html,/data-animation="units"/)
  assert.equal(data(cards.html).presentation.unitPlan.facts.total,36)
  const triangle=generate(examples.triangle,null,paper)
  assert.equal(triangle.answerCheck,'unverified')
  assert.equal(triangle.lesson.story.layout,'draw')
  assert.match(triangle.html,/data-animation="continuous"/)
})

test('52/12 animates individual items on paper, with the same derivation on slate',()=>{
  const result=generate(variant,null,{...paper,reference:'小林有 32 张，小悦有 20 张。'})
  assert.equal(result.answerCheck,'verified')
  assert.equal(result.lesson.story.answer,'小林有 32 张，小悦有 20 张。')
  const plan=data(result.html).presentation.unitPlan
  assert.deepEqual(plan.frames,['inventory','included','remainder','share','return','difference','combine'])
  assert.ok(sampleUnits(plan,0.5).items.length<52)
  for(let i=1;i<=plan.frames.length;i++){
    const {items}=sampleUnits(plan,i)
    assert.equal(new Set(items.map(item=>item.id)).size,52)
    assert.equal(items.filter(item=>item.orange).length,i===1?0:12)
  }
  const slate=generate(variant,null,{style:'slate'})
  assert.match(slate.html,/data-animation="continuous"/)
  assert.deepEqual(slate.lesson,result.lesson)
  assert.deepEqual(generate(variant,JSON.stringify(result.lesson),paper).lesson,result.lesson)
})

test('reversed comparison, odd total and full-width digits keep their meaning',()=>{
  const problem='小李和小王一共有２１本书。小李比小王少３本。两人各有多少本书？'
  const result=generate(problem,null,paper)
  assert.equal(result.answerCheck,'verified')
  assert.equal(result.lesson.story.answer,'小王有 12 本，小李有 9 本。')
  assert.match(result.html,/data-animation="units"/)
})

test('single discounts preserve exact amounts, including cents, in both styles',()=>{
  for(const [problem,reference] of [
    [examples.discount,'实付 78 元，省下 42 元。'],
    ['原价 100 元，现打七折。实付多少元？省下多少元？','实付 70 元，省下 30 元。'],
    ['一本书原价 99 元，打 8.5 折。实付多少元？省下多少元？','实付 84.15 元，省下 14.85 元。'],
    ['原价 999 元，现打九五折。实付多少元？省下多少元？','实付 949.05 元，省下 49.95 元。']
  ])for(const style of ['slate','paper']){
    const result=generate(problem,null,{style,reference})
    assert.equal(result.answerCheck,'verified')
    assert.equal(result.lesson.story.answer,reference)
    assert.match(result.html,/data-animation="continuous"/)
  }
  assert.equal(generate(examples.discount,null,{reference:'实付 42 元，省下 78 元。'}).issue.code,'reference')
  assert.equal(generate(examples.discount.replace('六五折','六五折，再减 5 元')).issue.code,'scope')
})

test('invalid input, out-of-scope questions and conflicting answers do not render',()=>{
  for(const [problem,options,code] of [
    ['',paper,'source'],['求圆锥的体积。',paper,'scope'],
    [variant.replace('52','51'),paper,'scope'],
    [variant.replace('52','91').replace('12','1'),paper,'layout'],
    [variant,{reference:'小林有 20 张，小悦有 32 张。'},'reference'],
    [examples.triangle,{reference:'24 平方厘米'},'reference']
  ]){
    const result=generate(problem,null,options)
    assert.equal(result.ok,false)
    assert.equal(result.issue.code,code)
    assert.ok(result.issue.hint)
    assert.equal(result.html,undefined)
  }
})

test('import never silently substitutes a local example or ignores the original question',()=>{
  const saved=generate(examples.cards,null,paper).lesson
  assert.equal(generate(variant,JSON.stringify(saved),paper).issue.code,'source')
  for(const text of ['', '{bad json'])assert.equal(generate(variant,text,paper).issue.code,'json')
  saved.story.answer='小林有 26 张，小悦有 10 张。'
  assert.equal(generate(examples.cards,JSON.stringify(saved.story),paper).issue.code,'answer')
  assert.equal(generate(examples.cards,null,paper).answerCheck,'verified')
})

test('Josephus counts clockwise, skips empty seats and resumes at the next person',async()=>{
  const {trace}=await import('./josephus.mjs')
  const {rounds,survivor}=trace(7,3)
  assert.deepEqual(rounds.map(round=>round.counted),[
    [1,2,3],[4,5,6],[7,1,2],[4,5,7],[1,4,5],[1,4,1]
  ])
  assert.deepEqual(rounds.map(round=>round.out),[3,6,2,7,5,1])
  assert.equal(survivor,4)
  assert.deepEqual(trace(1,3),{rounds:[],survivor:1})
  assert.equal(trace(5,2).survivor,3)
})

test('the Josephus dial moves clockwise across gaps and makes the final full turn',async()=>{
  const {trace,route}=await import('./josephus.mjs')
  const paths=trace(7,3).rounds.map(({counted})=>route(counted,7))
  assert.deepEqual(paths.map(angles=>angles.map(a=>Math.round(a*7/360))),[
    [0,1,2],[3,4,5],[6,7,8],[3,4,6],[0,3,4],[0,3,7]
  ])
  assert.equal(paths.at(-1).at(-1),360)
})

test('all 18 scroll stops pair the pointer with a seat and an unambiguous count',async()=>{
  const {trace,callsFor}=await import('./josephus.mjs')
  const {rounds}=trace(7,3)
  const stops=callsFor(rounds,7).flat()
  assert.equal(stops.length,18)
  stops.forEach(({seat,angle,count,leaves},i)=>{
    if(i)assert.ok(angle>stops[i-1].angle)
    assert.equal(Math.round(angle*7/360)%7+1,seat)
    assert.equal(count,i%3+1)
    assert.equal(leaves,count===3)
  })
  assert.deepEqual(stops.filter(stop=>stop.leaves).map(stop=>stop.seat),[3,6,2,7,5,1])
  assert.equal(stops.at(-1).angle-stops.at(-3).angle,360)
})

test('the displayed JavaScript and every animated array state agree with the dial',async()=>{
  const {readFileSync}=await import('node:fs')
  const {runInNewContext}=await import('node:vm')
  const {buildJosephus,trace}=await import('./josephus.mjs')
  const html=buildJosephus(readFileSync(new URL('./josephus.html',import.meta.url),'utf8'))
  const frames=JSON.parse(html.match(/const frames = (\[.*\])/)[1])
  const {rounds,survivor}=trace(7,3)
  const program=html.match(/<pre lang="en"><code>([\s\S]+?)<\/code><\/pre>/)[1]
    .replace(/<\/?span[^>]*>/g,'').replaceAll('&gt;','>')
  const output=[]
  runInNewContext(program,{console:{log:value=>output.push(value)}},{timeout:1000})
  assert.deepEqual(output,[survivor])
  const remaining=[1,2,3,4,5,6,7]
  let i=0
  assert.deepEqual(frames[0],{line:'init',ring:remaining,i})
  rounds.forEach(({out},n)=>{
    const start=i
    i=(start+2)%remaining.length
    assert.deepEqual(frames[2*n+1],{line:'index',ring:remaining,i,operand:start})
    assert.equal(remaining.splice(i,1)[0],out)
    assert.deepEqual(frames[2*n+2],{line:'splice',ring:remaining,i,operand:out})
  })
  assert.deepEqual(frames.slice(13),[
    {line:'condition',ring:[survivor],i:0},
    {line:'print',ring:[survivor],i:0}
  ])
})

test('the offline derivation keeps one person matrix from the first step to the formula',async()=>{
  const {readFileSync}=await import('node:fs')
  const {buildJosephus,ring}=await import('./josephus.mjs')
  const html=buildJosephus(readFileSync(new URL('./josephus.html',import.meta.url),'utf8'))
  const math=html.slice(html.indexOf('id="math"'),html.indexOf('id="code"'))
  assert.equal(math.match(/<figure>/g).length,1)
  assert.equal(math.match(/<table/g).length,1)
  assert.doesNotMatch(math,/旧位置|新位置|id="compare"/)
  assert.equal(math.match(/f\(n\) =/g).length,1)
  assert.match(math,/4 人　1 \+ 3 = 4 步，绕一圈余 0 步/)
  assert.match(math,/7 人　0 \+ 3 = 3 步/)
  assert.equal(math.match(/class="survivor" data-seat="4"/g).length,7)
  assert.equal(html.match(/出列顺序/g).length,1)
  assert.match(html,/3 → 6 → 2 → 7 → 5 → 1/)
  assert.equal(html.match(/<li data-seat=/g).length,18)
  assert.match(html,/>5 号报 2<\/li>/)
  assert.doesNotMatch(html,/<(?:script|img) [^>]*src=|setTimeout|setInterval/)
  for(const svg of [ring(true),ring(false)]){
    const plate=svg.match(/<radialGradient id="lens-plate"[^>]*>([\s\S]*?)<\/radialGradient>/)[1]
    assert.equal(plate.match(/<stop offset=/g).length,13)
    assert.doesNotMatch(svg,/M-5 0h10M0-5v10|pointer-angle-readout/)
    assert.match(svg,/<use href="#waveform-ticks"\/>/)
    assert.match(svg,/prefers-reduced-motion:no-preference/)
    assert.equal(svg.match(/id="waveform-ticks" d="([^"]+)"/)[1].match(/M/g).length,360)
    assert.equal(svg.match(/id="inner-index-ticks" d="([^"]+)"/)[1].match(/M/g).length,180)
  }
})

test('the first speaker stays on the left and the survivor keeps their seat across every row',async()=>{
  const {positionMatrix}=await import('./position-matrix.mjs')
  const {roundOrders,trace,survivorPositions}=await import('./josephus.mjs')
  const {default:parse5}=await import('parse5')
  const children=(node,tag)=>node.childNodes.filter(el=>el.tagName===tag)
  const attr=(node,key)=>node.attrs.find(a=>a.name===key)?.value
  for(const [size,interval] of [[7,3],[3,2],[5,11]]){
    const frames=[]
    const {survivor}=trace(size,interval,frame=>frames.push(frame))
    const orders=roundOrders(frames)
    const positions=survivorPositions(size,interval)
    if(size===7)assert.deepEqual(orders,[
      [4],[1,4],[1,4,5],[4,5,7,1],[7,1,2,4,5],[4,5,6,7,1,2],[1,2,3,4,5,6,7]
    ])
    const [table]=children(parse5.parseFragment(positionMatrix(positions,orders)),'table')
    const rows=children(children(table,'tbody')[0],'tr')
    assert.equal(rows.length,size)
    rows.forEach((row,i)=>{
      const cells=children(row,'td')
      const result=cells.pop()
      assert.equal(result.childNodes[0].value,positions[i]+' 步')
      assert.equal(cells.length,size)
      assert.deepEqual(cells.slice(0,i+1).map(cell=>Number(attr(cell,'data-seat'))),orders[i])
      assert.equal(orders[i][positions[i]],survivor)
      cells.forEach((cell,column)=>{
        assert.equal(attr(cell,'class'),column===positions[i]?'survivor':column<=i?'member':'vacant')
      })
      if(size===7 && (i===3||i===6)){
        const route=children(cells[0],'svg')[0]
        assert.equal(attr(route,'class'),i===3?'route lap':'route')
        assert.equal(children(route,'path').length,i===3?4:3)
      }
    })
  }
  assert.throws(()=>positionMatrix([0,2],[[1],[1,2]]),RangeError)
})

test('zero-based Josephus recurrence matches the seats left by simulation',async()=>{
  const {trace,survivorPositions}=await import('./josephus.mjs')
  assert.deepEqual(survivorPositions(7,3),[0,1,1,0,3,0,3])
  for(const interval of [1,2,3,6,11]){
    survivorPositions(20,interval).forEach((position,i)=>{
      assert.equal(position+1,trace(i+1,interval).survivor)
    })
  }
})

test('the JSON tab copies the exact importable story for the current problem',async()=>{
  const {storyText}=await import('./demo-engine.mjs')
  const problems=[...Object.values(examples),variant]
  problems.forEach(problem=>{
    const {ok,text}=storyText(problem)
    assert.equal(ok,true)
    assert.deepEqual(JSON.parse(text),generate(problem).lesson.story)
    assert.deepEqual(generate(problem,text).lesson,generate(problem).lesson)
  })
  const custom=generate(variant).lesson
  custom.story.title='读懂题目里的数量关系'
  assert.deepEqual(JSON.parse(storyText(variant,JSON.stringify(custom)).text),custom.story)
  assert.equal(storyText(examples.cards,JSON.stringify(custom)).issue.code,'source')
  assert.equal(storyText(variant,'oops').issue.code,'json')
  assert.equal(storyText(variant,'{}').ok,false)
  assert.equal(storyText('求圆锥的体积。').issue.code,'scope')
  assert.equal(storyText('').issue.code,'source')
})

test('Pages links track content, preserve anchors and reject missing assets',async()=>{
  const {assetLinks}=await import('./asset-links.mjs')
  const external='<a href="https://example.org/?x=1#demo"></a><a href="#create"></a>'
  const home='<link href="editor.css"><script src="generator.js"></script><a href="lesson.html#q1-s1"></a>'+external
  const files=new Map([['editor.css','abc'],['generator.js','代码'],['lesson.html','图解']])
  const before=assetLinks(home,files)
  assert.match(before,/href="editor\.css\?h=ba7816bf8f01cfea"/)
  assert.match(before,/src="generator\.js\?h=[a-f0-9]{16}"/)
  assert.match(before,/href="lesson\.html\?h=[a-f0-9]{16}#q1-s1"/)
  assert.ok(before.endsWith(external))
  assert.equal(assetLinks(home,files),before)
  files.set('editor.css','')
  assert.equal(assetLinks(home,files),before.replace('ba7816bf8f01cfea','e3b0c44298fc1c14'))
  files.delete('generator.js')
  assert.throws(()=>assetLinks(home,files),/Broken link: generator\.js/)
})

test('the comic holds one court and layers reactions until the dunk',async()=>{
  const {readFileSync}=await import('node:fs')
  const read=name=>readFileSync(new URL(name,import.meta.url))
  const home=read('index.html').toString()
  assert.ok(/<a [^>]*href="comic\.html"[^>]*>(?:(?!<\/a>)[\s\S])*?<h3>互动漫画<\/h3>/.test(home))
  const comic=read('comic.html').toString()
  const pages=Array.from(comic.matchAll(/<img src="([^"]+)" alt="[^"]+"/g),match=>match[1])
  assert.deepEqual(pages,['rebound.webp','reaction.webp','finish.webp'])
  pages.forEach(file=>assert.equal(read(file).toString('ascii',8,12),'WEBP'))
  assert.equal(comic.match(/<article\b/g)?.length,1)
  assert.match(comic,/position:\s*sticky/)
  const title='スラムダンク第84話「勝敗」'
  assert.ok(comic.includes('<title>'+title+'</title>'))
  assert.equal(comic.match(/<h1[^>]*>(.*?)<\/h1>/)[1].replace(/<[^>]+>/g,''),title)
  const {runInNewContext}=await import('node:vm')
  const script=comic.match(/<script id="sequence">([\s\S]*?)<\/script>/)[1]
  const {stateAt,impact,nextStop,createReactions,spinRate}=runInNewContext(
    script+'\n;({stateAt,impact,nextStop,createReactions,spinRate})',{},{timeout:1000})
  const stops=[0,1,2,3,4,5,6,7,8]
  const frames=stops.map(p=>stateAt(p))
  assert.deepEqual(frames.map(f=>f.view),['shot','miss','miss','reach','rise','rise','rise','rise','side'])
  assert.deepEqual(frames.map(f=>f.faces),[0,0,0,0,0,0,5,5,0])
  const closeups=[5.3,5.8,6.3,6.8,7.3]
  const active=p=>stateAt(p,true).faces
  assert.deepEqual(closeups.map(active),[1,2,3,4,5])
  assert.deepEqual(closeups.toReversed().map(active),[5,4,3,2,1])
  assert.equal(active(7.68),0)
  assert.equal(stateAt(5).grab,true)
  assert.ok(closeups.every(p=>!stateAt(p).grab&&!stateAt(p).snap))
  assert.deepEqual([5,...closeups].map(p=>nextStop(p,true)).map(active),[1,2,3,4,5,0])
  assert.equal(nextStop(nextStop(5)),8)
  assert.equal(nextStop(8),0)
  const sample=createReactions()
  assert.equal(sample(5,0).faces,0)
  assert.deepEqual([0,175,360,495,680].map(ms=>sample(5.3,ms).faces),[1,2,3,4,5])
  assert.equal(sample(5.3,680).delay,400)
  assert.equal(sample(6.35,1079).autoDunk,false)
  assert.equal(sample(6.35,1080).autoDunk,true)
  assert.equal(sample(6,1500).delay,0)
  assert.equal(sample(5.12,1700).faces,5)
  assert.equal(sample(5.08,1750).faces,0)
  assert.equal(sample(5.15,1800).faces,5)
  assert.equal(sample(5,1900).faces,0)
  assert.equal(sample(6.2,2100).faces,1)
  assert.equal(sample(8,2110).delay,0)
  assert.equal(sample(7,2130).faces,5)
  assert.equal(sample(7,2130).autoDunk,false)
  assert.equal(sample(7,2130).delay,0)
  assert.equal(sample(0,2200).faces,0)
  assert.equal(sample(6.3,2300,true).faces,3)
  assert.equal(sample(6.3,2350,true).delay,0)
  assert.equal(sample(7.3,2400,true).delay,0)
  assert.equal(sample(7.3,3400,true).autoDunk,false)
  const replay=createReactions()
  replay(5.3,0)
  assert.equal(replay(5.3,650).delay,400)
  assert.equal(replay(5,1000).delay,0)
  assert.equal(replay(5,1100).autoDunk,false)
  assert.equal(replay(5.3,1200).faces,1)
  assert.equal(replay(5.3,1850).delay,400)
  assert.equal(replay(8,1900).autoDunk,false)
  assert.equal(replay(8,2250).delay,0)
  assert.equal(spinRate(0),0)
  assert.ok(spinRate(1)>spinRate(3.7)&&spinRate(3.7)>0)
  assert.equal(spinRate(4),0)
  assert.equal(spinRate(5),0)
  assert.equal(spinRate(1,true),0)
  assert.doesNotMatch(comic,/--show|--order/)
  assert.equal(stateAt(1).jump.foreground,0)
  assert.equal(stateAt(2).jump.foreground,1)
  assert.equal(stateAt(2.54).jump.foreground,1)
  assert.equal(stateAt(2.55).jump.foreground,0)
  assert.equal(stateAt(2.54,true).jump.foreground,1)
  assert.equal(stateAt(2.55,true).jump.foreground,0)
  assert.doesNotMatch(comic,/class="shade"|--foreground|--focus/)
  assert.equal(impact(2.54,2.55),'flyby')
  assert.equal(impact(2.55,3),null)
  assert.equal(impact(3,4),null)
  assert.equal(impact(4,2),null)
  assert.equal(impact(2,4),'flyby')
  assert.equal(impact(0,5),'catch')
  assert.equal(stateAt(2.55).light,0)
  assert.ok(stateAt(3).light>0)
  assert.ok(stateAt(3.5).light>stateAt(3).light)
  assert.ok(stateAt(4).light>stateAt(3.5).light)
  const climb=[2.55,3,3.45,3.8,4].map(p=>stateAt(p).jump)
  assert.ok(climb.every(({gap,reach},i)=>i===0||
    (gap<climb[i-1].gap&&reach<climb[i-1].reach)))
  assert.equal(climb.at(-1).gap,0)
  const apex=climb.at(-1).reach
  const flight=Array.from({length:246},(_,i)=>stateAt(2.55+i/100).jump)
  assert.ok(flight.every(({reach,gap})=>reach-gap>=apex-1e-6&&gap>=0))
  assert.deepEqual(stateAt(4).jump,stateAt(5).jump)
  assert.equal(stateAt(5).light,1)
  const light=comic.match(/<svg id="light"[^>]*>([\s\S]*?)<\/svg>/)[1]
  assert.match(light,/<g id="markings">\s*<use href="#shohoku"\/>\s*<use href="#ten"\/>\s*<\/g>/)
  assert.match(light,/<filter id="halo"[^>]*>[\s\S]*?<feGaussianBlur/)
  assert.match(light,/<use href="#markings" fill="#[0-9a-f]+" filter="url\(#halo\)"\/>\s*<use href="#markings" fill="#fff"\/>/)
  assert.doesNotMatch(light,/#32537b|stroke=|<\/defs>[\s\S]*?<path/)
  assert.equal(stateAt(4).jump.foreground,0)
  assert.equal(stateAt(3).jump.foreground,0)
  assert.deepEqual(stateAt(4.5,true).jump,stateAt(4,true).jump)
  assert.deepEqual(stateAt(7).jump,stateAt(5).jump)
  const base=({jump,light,burst})=>({jump,light,burst})
  const held=base(stateAt(4.72))
  closeups.concat(7.67).forEach(p=>{
    assert.deepEqual(base(stateAt(p)),held)
    assert.deepEqual(base(stateAt(p,true)),held)
  })
  // Changing a reaction may only reframe its inset, never the court beneath it.
  assert.equal(/#rise\[data-panel|\.dataset\.panel/.test(comic),false)
  assert.deepEqual(Array.from(comic.matchAll(/\.cut\[data-panel=(\w+)\]/g),m=>m[1]).sort(),['left','right','wide'])
  assert.equal(stateAt(3).stage,stateAt(4).stage)
  assert.equal(stateAt(5).stage,stateAt(4).stage)
  assert.equal(comic.match(/class="reaction"/g)?.length,1)
  assert.match(comic,/class="loose"/)
  assert.match(comic,/class="bounce" data-frame="0:4"/)
  assert.match(comic,/id="ball"/)
  assert.deepEqual(stops.toReversed().map(p=>stateAt(p)).reverse(),frames)
  assert.equal(impact(0,1),null)
  assert.equal(stateAt(4.71).snap,false)
  assert.equal(stateAt(4.72).snap,true)
  assert.equal(impact(4.71,4.72),'catch')
  assert.equal(impact(4.72,5),null)
  assert.equal(impact(5,4),null)
  assert.equal(impact(4,5),'catch')
  const sounds=stops.slice(1).map((to,i)=>impact(stops[i],to)).filter(Boolean)
  assert.deepEqual(sounds,['flyby','catch','rim'])
  assert.equal(impact(7,8),'rim')
  assert.equal(impact(8,8),null)
  assert.equal(impact(8,7),null)
  assert.equal(impact(8,0),null)
  assert.equal(impact(0,8),'rim')
  assert.match(comic,/<figure class="side" data-frame="2:2"/)
  assert.doesNotMatch(comic,/data-frame="2:1"|function motor\(/)
  assert.match(comic,/井上雄彦[\s\S]*BV1X9gqzTEt4[\s\S]*youtube\.com\/watch\?v=-8Z1kwrTDno/)
  assert.doesNotMatch(comic,/B-25|createOscillator|createBufferSource|rim\(output\)|plane\.volume/)
  const clips=Array.from(comic.matchAll(/<audio [^>]*src="([^"]+)"/g),match=>match[1])
  assert.deepEqual(clips,['flyby.mp3','catch.mp3','dunk.mp3'])
  assert.ok(read('flyby.mp3').length>50000)
  assert.ok(read('dunk.mp3').length>50000)
  assert.doesNotMatch(comic,/<video\b|<iframe\b|autoplay/i)
})

test('the comic holds the selected flyby, short catch and full dunk recordings',async()=>{
  const {readFileSync}=await import('node:fs')
  const {createHash}=await import('node:crypto')
  const digest=file=>createHash('sha256').update(readFileSync(new URL(file,import.meta.url))).digest('hex')
  assert.equal(digest('flyby.mp3'),'6b1ce11d01348bd8988b24027dfc09cb2af6bf4575190d35ae1bf1774622442d')
  assert.equal(digest('catch.mp3'),'0bddb9c63188057b61d73986239e42fd12aa50e73e5b2933f6bd80e6cc3f9d7c')
  assert.equal(digest('dunk.mp3'),'559a6fddab068d92bfc4f59904257369adb01514f194598f304d63048983a12a')
})

test('the source panel has one editable JSON field and no separate AI import',async()=>{
  const {readFileSync}=await import('node:fs')
  const {default:parse5}=await import('parse5')
  const document=parse5.parse(readFileSync(new URL('./index.html',import.meta.url),'utf8'))
  const elements=node=>[node,...(node.childNodes??[]).flatMap(elements)]
  const attr=(node,key)=>node.attrs?.find(a=>a.name===key)?.value
  const all=elements(document)
  const drafts=all.filter(node=>attr(node,'id')==='draft')
  assert.equal(drafts.length,1)
  const [draft]=drafts
  const panel=all.find(node=>attr(node,'id')==='source-panel')
  assert.ok(elements(panel).includes(draft))
  assert.equal(draft.tagName,'textarea')
  assert.equal(attr(draft,'readonly'),undefined)
  assert.equal(attr(draft,'aria-label'),'分镜 JSON')
  assert.equal(all.some(node=>attr(node,'id')==='ai'),false)
})

test('edited JSON renders as written and invalid drafts never revert to examples',async()=>{
  const {storyText}=await import('./demo-engine.mjs')
  const story=JSON.parse(storyText(variant).text)
  story.title='两人相差十二张卡片'
  const edited=JSON.stringify(story)
  assert.deepEqual(generate(variant,edited,paper).lesson.story,story)
  assert.equal(generate(variant,edited.slice(0,-1),paper).issue.code,'json')
  assert.equal(generate(variant,'',paper).issue.code,'json')
  assert.match(generate('求圆锥的体积。',null,paper).issue.hint,/分镜 JSON/)
})
