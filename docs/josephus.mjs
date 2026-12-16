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

const {rounds,survivor}=trace(7,3)
const notes=[
  '从 1 号开始。报到 3 的人出列，下一位重新报 1。',
  '3 号离开后，轮到 4 号先报。每次都从空位的下一人起算。',
  '7 号报 1，再绕回 1 号报 2，最后由 2 号报 3。',
  '3 号和 6 号都已离开。报数时跳过空位，只数还在圈里的人。',
  '剩下 1、4、5 号。上一轮在 7 号结束，这次从 1 号开始。',
  '只剩两个人也要数满三次。1 号报 1，4 号报 2，又轮到 1 号报 3。'
]

function seat(_,i){
  const theta=i*2*Math.PI/7
  const x=(250+105*Math.sin(theta)).toFixed(2)
  const y=(152-105*Math.cos(theta)).toFixed(2)
  return `<g class="seat" data-seat="${i+1}" transform="translate(${x} ${y})">
    <circle r="23"/><text y="8">${i+1}</text>
  </g>`
}

export function ring(preview){
  const accent=rounds[0].out
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${preview?'0 0 500 304':'74 -10 352 324'}" aria-hidden="true">
    <defs><pattern id="paper" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M8 10h4m-2-2v4" stroke="#b6c6ff" stroke-opacity=".12"/>
    </pattern></defs>
    <style>
      text{fill:#f9faff;text-anchor:middle;font-family:system-ui,sans-serif}
      .seat circle{fill:#343f60;stroke:#bdcbf5;stroke-width:1.6}
      .seat text{font:bold 25px Georgia,serif}
      ${preview?`[data-seat="1"] circle,[data-seat="2"] circle{fill:#bfcffc}
      [data-seat="1"] text,[data-seat="2"] text{fill:#202942}
      [data-seat="${accent}"] circle{fill:#ffac79;stroke:#ffac79}
      [data-seat="${accent}"] text{fill:#202942}`:''}
    </style>
    <rect x="0" y="-12" width="500" height="328" fill="#222b46"/>
    <rect x="0" y="-12" width="500" height="328" fill="url(#paper)"/>
    <circle cx="250" cy="152" r="105" fill="none" stroke="#a2b6ed" stroke-width="1.5" stroke-dasharray="5 5"/>
    <path d="M220 106a55 55 0 0 1 64 3m-2-11 3 12-12 1" stroke="#a9c3ff" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    ${Array.from({length:7},seat).join('')}
    <text id="status" x="250" y="153" style="font-size:24px;font-weight:600">7 人围圈</text>
    <text id="detail" x="250" y="182" style="font-size:17px;fill:#bacbf4">报 3 出列</text>
  </svg>`
}

function roundText({counted,out},i){
  return `<section class="step" data-counted="${counted.join(',')}" data-out="${out}">
    <small>第 ${i+1} 轮</small>
    <h2>${out} 号出列</h2>
    <div class="sequence" aria-label="报数顺序">${counted.join(' 号 → ')} 号</div>
    <p>${notes[i]}</p>
  </section>`
}

export function buildJosephus(template){
  return template.replace('<!-- ring -->',ring(false))
    .replace('<!-- rounds -->',rounds.map(roundText).join('\n'))
    .replaceAll('<!-- survivor -->',String(survivor))
    .replace('<!-- order -->',rounds.map(r=>r.out).join(' → '))
}
