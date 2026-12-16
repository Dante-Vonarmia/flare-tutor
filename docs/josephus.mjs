import {dial} from './josephus-dial.mjs'

// A seat keeps its original number as the array of remaining seats shrinks.
export function trace(size,interval){
  const seats=Array.from({length:size},(_,i)=>i+1)
  const rounds=[]
  let start=0
  while(seats.length>1){
    const counted=Array.from({length:interval},(_,i)=>seats[(start+i)%seats.length])
    const index=(start+interval-1)%seats.length
    const [out]=seats.splice(index,1)
    rounds.push({counted,out})
    start=index%seats.length
  }
  return {rounds,survivor:seats[0]}
}

// Keep turns unwrapped. In the last round 1 → 4 → 1 travels a full circle.
export function route(counted,size){
  let position=counted[0]-1
  return counted.map((seat,i)=>{
    if(i) position+=(seat-counted[i-1]+size)%size || size
    return position*360/size
  })
}

const size=7
const interval=3
const {rounds,survivor}=trace(size,interval)
const pad=n=>String(n).padStart(2,'0')
const notes=[
  ['从 1 号开始','第一轮，座号恰好和报的数一样。'],
  ['4 号为什么报 1？','3 号出列后，轮到 4 号。每轮都从 1 重新数。'],
  ['过了 7 号呢？','7 号和 1 号相邻。7 号报 1，接着就该 1 号报 2。'],
  ['空位不算','6 号已经出列。5 号报完 2，下一位是谁？'],
  ['还剩三个人','从 1 号开始，只剩 1 号、4 号和 5 号依次报数。'],
  ['两个人怎么数到 3？','1 号报 1，4 号报 2。再往前，又轮到 1 号。']
]

export function ring(preview){
  return dial(preview,size,rounds[0].out)
}

export function survivorPositions(size,interval){
  const positions=[0]
  for(let n=2;n<=size;n++) positions.push((positions.at(-1)+interval)%n)
  return positions
}

// One continuous clockwise route, including the handoff between rounds.
export function callsFor(rounds,size){
  const stops=route(rounds.flatMap(round=>round.counted),size)
  let index=0
  return rounds.map(({counted})=>counted.map((seat,i)=>({
    seat,angle:stops[index++],count:i+1,leaves:i===counted.length-1
  })))
}

function roundText(calls,i){
  const [heading,explanation]=notes[i]
  return `<section class="step round" id="round-${i+1}" data-out="${calls.at(-1).seat}">
    <div class="copy">
      <small>第 ${pad(i+1)} 轮 <span>/ ${pad(rounds.length)}</span></small>
      <h2>${heading}</h2>
      <p>${explanation}</p>
      <ol class="sequence" aria-label="报数顺序">
        ${calls.map(({seat,angle,count,leaves})=>`<li data-seat="${seat}" data-angle="${angle}">
          <span>报 ${count}</span><b>${seat} 号${leaves?'<em>出列</em>':''}</b>
        </li>`).join('')}
      </ol>
    </div>
  </section>`
}

function row(label,values){
  return `<tr><th scope="row">${label}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`
}

export function buildJosephus(template){
  const positions=survivorPositions(size,interval)
  // Keep columns in the original seat order while changing the starting point.
  const old=positions.map((_,i)=>i)
  const remaining=old.slice(interval).concat(old.slice(0,interval-1))
  const next=old.map(i=>remaining.includes(i)?remaining.indexOf(i):'—')
  const calculations=positions.map((p,i)=>{
    if(!i)return '<span>f(1) = 0</span>'
    const sum=positions[i-1]+interval
    const division=sum<i+1 ? `${sum} 小于 ${i+1}，余数仍是 ${p}` :
      `${sum} 除以 ${i+1}，商 ${Math.floor(sum/(i+1))} 余 ${p}`
    return `<span hidden>f(${i+1}) = (${positions[i-1]} + ${interval}) mod ${i+1} = ${p}
      <span class="relation">${division}</span></span>`
  })
  return template.replace('<!-- ring -->',ring(false))
    .replace('<!-- rounds -->',callsFor(rounds,size).map(roundText).join('\n'))
    .replace('<!-- mapping -->',row('座号',old.map(i=>i+1))+row('旧位置',old)+row('新位置',next))
    .replace('<!-- positions -->',row('人数',old.map(i=>i+1))+row('位置',positions))
    .replace('<!-- calculations -->',calculations.join(''))
    .replaceAll('<!-- survivor -->',String(survivor))
    .replace('<!-- order -->',rounds.map(r=>r.out).join(' → '))
    .replace('<!-- ledger -->',rounds.map(()=>'<i>–</i>').join(''))
}
