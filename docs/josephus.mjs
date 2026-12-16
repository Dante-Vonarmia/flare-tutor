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
const {rounds,survivor}=trace(size,3)
const step=360/size
const pad=n=>String(n).padStart(2,'0')
const notes=[
  ['从 1 号开始','1 号报 1，2 号报 2。轮到 3 号，正好报到 3。'],
  ['下一位重新报 1','3 号出列，紧挨着的 4 号先报。'],
  ['过了 7 号呢？','7 号报 1。沿着圆往前，下一位就是 1 号，这次他报 2。'],
  ['空位不算','6 号已经出列。5 号报完 2，就该 7 号报 3。'],
  ['还剩三个人','从 1 号开始，三个人各报一次，正好数到 5 号。'],
  ['两个人怎么数到 3？','1 号报 1，4 号报 2。再往前，又轮到 1 号了。']
]

function ticks(count,radius,length){
  return Array.from({length:count},(_,i)=>{
    const angle=2*Math.PI*i/count
    const point=r=>`${+(Math.sin(angle)*r).toFixed(2)} ${+(-Math.cos(angle)*r).toFixed(2)}`
    return `M${point(radius)}L${point(radius-length)}`
  }).join('')
}

function seat(i,preview){
  const angle=i*step
  const state=preview ? ['called','called','out'][i] : i===0?'called':''
  return `<g class="seat ${state||''}" data-seat="${i+1}" transform="rotate(${angle})">
    <path class="index" d="M0 -279v31"/>
    <g transform="translate(0 -202) rotate(${-angle})">
      <text dy=".34em">${pad(i+1)}</text>
      <path class="cut" d="M-24 17 24 -17"/>
    </g>
    <circle cy="-158" r="3.2"/>
  </g>`
}

// The cover is the first settled round of the same dial as the offline lesson.
export function ring(preview){
  const target=preview?2*step:0
  const frame=preview?'500 304':'600 600'
  return `<svg class="dial" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${frame}" aria-hidden="true">
    <defs>
      <radialGradient id="glass">
        <stop stop-color="#020405"/><stop offset=".5" stop-color="#06090b"/>
        <stop offset=".86" stop-color="#141a1e"/><stop offset="1" stop-color="#080a0c"/>
      </radialGradient>
      <radialGradient id="aura">
        <stop stop-color="#a3ffdf" stop-opacity=".15"/><stop offset="1" stop-color="#80ffd5" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="beam" x1="0" x2="1">
        <stop stop-color="#8cffe0" stop-opacity="0"/><stop offset="1" stop-color="#8cffe0" stop-opacity=".18"/>
      </linearGradient>
      <filter id="light" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="5"/>
      </filter>
    </defs>
    <style>
      .dial { background:#080a0c; color:#a3ffdf }
      .dial text { fill:currentColor; text-anchor:middle; font-family:"Helvetica Neue",Arial,sans-serif; font-variant-numeric:tabular-nums }
      .dial .seat { color:#f0f4f5; fill:currentColor }
      .dial .seat text { font-size:${preview?43:35}px; font-weight:400; letter-spacing:-1px }
      .dial .index { stroke:currentColor; stroke-width:2 }
      .dial .called { color:#a3ffdf }
      .dial .empty { color:#555e64 }
      .dial .empty .index { stroke-opacity:.3 }
      .dial .out { color:#ff916e }
      .dial .cut { display:none; stroke:currentColor; stroke-width:2 }
      .dial .empty .cut { display:block }
      .dial #status { font-size:${preview?99:86}px; font-weight:300; letter-spacing:-.045em }
      .dial #detail { font:${preview?24:20}px system-ui,sans-serif; letter-spacing:.18em; fill:#d0d8dc }
    </style>
    ${preview?`<path fill="#080a0c" d="M0 0h500v304H0z"/>
      <path d="M24 28h9m-4.5-4.5v9M467 28h9m-4.5-4.5v9M24 276h9m-4.5-4.5v9M467 276h9m-4.5-4.5v9" stroke="#828d92"/>
      <path d="M28 152h90m264 0h90" stroke="#454d51"/>`:''}
    <g transform="${preview?'translate(250 152) scale(.488)':'translate(300 300)'}">
      <circle r="282" fill="url(#glass)" stroke="#3f484d"/>
      <g fill="none">
        <circle r="271" stroke="#343c40"/>
        <path stroke="#748184" stroke-opacity=".72" stroke-width="1.2" d="${ticks(294,268,20)}"/>
        <path stroke="#b8c0c3" d="${ticks(42,268,29)}"/>
        <circle r="233" stroke="#444d50"/>
        <circle r="158" stroke="#373e42"/>
        <circle r="138" stroke="#7d888e" stroke-width="3" stroke-dasharray="1 5.19359"/>
        <path d="M-124 0h24m200 0h24M0 102v19M0 -102v-19" stroke="#5e6c70"/>
        <path d="M-239 -231h16m-8-8v16M223 -231h16m-8-8v16M-239 231h16m-8-8v16M223 231h16m-8-8v16" stroke="#576269"/>
        <g transform="rotate(-90)">
          <circle id="trail" r="282" pathLength="360" stroke="#9fffe0" stroke-width="3" stroke-dasharray="${target} 360"/>
        </g>
      </g>
      <g id="hand" transform="rotate(${target})">
        <path d="M-204 -178A271 271 0 0 1 0 -271V-138A138 138 0 0 0 -104 -91Z" fill="url(#beam)"/>
        <path d="M-219 -191A291 291 0 0 1 0 -291v9M-215 -188A286 286 0 0 1 0 -286" stroke="#a3ffdf" stroke-opacity=".6" fill="none"/>
        <circle cy="-253" r="85" fill="url(#aura)"/>
        <path d="M0 -107V-171M0 -233V-295" stroke="#a3ffdf" stroke-width="2"/>
        <path d="M-6 -295H6L0 -283Z" fill="#c7ffef"/>
        <circle cy="-158" r="11" fill="#83ffda" filter="url(#light)"/>
        <circle cy="-158" r="5" fill="white"/>
      </g>
      ${Array.from({length:size},(_,i)=>seat(i,preview)).join('')}
      <g id="readout" class="${preview?'out':''}">
        <text id="status" y="12">${preview?pad(rounds[0].out):pad(size)}</text>
        <text id="detail" x="2" y="61">${preview?'本轮出列':'圈内人数'}</text>
      </g>
    </g>
  </svg>`
}

function roundText({counted,out},i){
  const [heading,explanation]=notes[i]
  const stops=route(counted,size)
  return `<section class="step" id="round-${i+1}" data-stops="${stops}" data-out="${out}">
    <small>第 ${pad(i+1)} 轮 <span>/ ${pad(rounds.length)}</span></small>
    <h2>${heading}</h2>
    <p>${explanation}</p>
    <ol class="sequence" aria-label="报数顺序">
      ${counted.map((seat,i)=>`<li data-number="${seat}"><span>报 ${i+1}</span>${seat} 号${i===2?'<em>出列</em>':''}</li>`).join('')}
    </ol>
  </section>`
}

export function survivorPositions(size,interval){
  const positions=[0]
  for(let n=2;n<=size;n++) positions.push((positions.at(-1)+interval)%n)
  return positions
}

function row(label,values){
  return `<tr><th scope="row">${label}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`
}

export function buildJosephus(template){
  const positions=survivorPositions(size,3)
  const next=Array.from({length:size-1},(_,i)=>i)
  const original=next.map(i=>(i+rounds[0].out)%size)
  return template.replace('<!-- ring -->',ring(false))
    .replace('<!-- rounds -->',rounds.map(roundText).join('\n'))
    .replace('<!-- mapping -->',row('座号',original.map(i=>i+1))+row('新位置',next)+row('旧位置',original))
    .replace('<!-- positions -->',row('人数',positions.map((_,i)=>i+1))+row('留下的位置',positions))
    .replaceAll('<!-- survivor -->',String(survivor))
    .replace('<!-- order -->',rounds.map(r=>r.out).join(' → '))
    .replace('<!-- ledger -->',rounds.map(()=>'<i>–</i>').join(''))
}
