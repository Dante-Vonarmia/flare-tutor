import {dial} from './josephus-dial.mjs'
import {positionMatrix} from './position-matrix.mjs'

// A seat keeps its original number as the array of remaining seats shrinks.
export function trace(size,interval,record){
  const ring=Array.from({length:size},(_,i)=>i+1)
  const rounds=[]
  let i=0
  const snapshot=(line,operand)=>record?.({line,ring:[...ring],i,operand})
  snapshot('init')
  while(ring.length>1){
    const counted=Array.from({length:interval},(_,step)=>ring[(i+step)%ring.length])
    const start=i
    i=(i+interval-1)%ring.length
    snapshot('index',start)
    const [out]=ring.splice(i,1)
    // Removing the tail can leave i equal to the new length. The next
    // modulo wraps it. Do not silently reset i in the code visualization.
    snapshot('splice',out)
    rounds.push({counted,out})
  }
  snapshot('condition')
  snapshot('print')
  return {rounds,survivor:ring[0]}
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
const frames=[]
const {rounds,survivor}=trace(size,interval,frame=>frames.push(frame))
const notes=[
  ['从 1 号开始','顺时针数，第三个人出列。'],
  ['轮到 4 号','3 号出列后，4 号重新从 1 报起。'],
  ['过了 7 号呢？','首尾相连，7 号的下一位是 1 号。'],
  ['跳过空位','6 号已出列，5 号之后轮到 7 号。'],
  ['还剩三个人','1 号、4 号、5 号各报一次，正好数到 3。'],
  ['两个人怎么数到 3？','1 号报 1，4 号报 2，又轮到 1 号报 3。']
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
      <small>第 ${i+1} 轮</small>
      <h2>${heading}</h2>
      <p>${explanation}</p>
      <ol class="sequence" aria-label="报数顺序">
        ${calls.map(({seat,angle,count,leaves})=>`<li data-seat="${seat}" data-angle="${angle}">${seat} 号报 ${count}${leaves?'，出列':''}</li>`).join('')}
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
    const answer=i===positions.length-1 ? `<span class="relation">位置 ${p} 对应 ${p+1} 号</span>` : ''
    return `<span hidden>f(${i+1}) = (${positions[i-1]} + ${interval}) mod ${i+1} = ${p}
      ${answer}</span>`
  })
  return template.replace('<!-- ring -->',ring(false))
    .replace('<!-- rounds -->',callsFor(rounds,size).map(roundText).join('\n'))
    .replace('<!-- mapping -->',row('座号',old.map(i=>i+1))+row('旧位置',old)+row('新位置',next))
    .replace('<!-- positions -->',positionMatrix(positions))
    .replace('<!-- frames -->',JSON.stringify(frames))
    .replace('<!-- indices -->',old.map(i=>`<span>${i}</span>`).join(''))
    .replace('<!-- items -->',old.map(i=>`<span style="--slot:${i}">${i+1}</span>`).join(''))
    .replace('<!-- calculations -->',calculations.join(''))
    .replaceAll('<!-- survivor -->',String(survivor))
    .replace('<!-- order -->',rounds.map(r=>r.out).join(' → '))
}
