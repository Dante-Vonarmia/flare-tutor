// Monochrome instrument, in the design's 940 × 940 coordinate space.
// The viewport crops the margins. The seat overlay has no effect on the scale.
const plate=[
  [0,'010101'],[48,'010202'],[80,'010203'],[116,'020203'],[144,'020304'],
  [160,'030304'],[193,'040405'],[218,'040506'],[241,'050507'],[276,'050607'],
  [300,'060608'],[336,'060709'],[400,'060709']
]
const point=(r,deg)=>{
  const a=deg*Math.PI/180
  return `${+(r*Math.cos(a)).toFixed(2)} ${+(r*Math.sin(a)).toFixed(2)}`
}
function arc(r,start,degrees){
  const segments=Math.ceil(degrees*Math.PI/180*75)
  return 'M'+Array.from({length:segments+1},(_,i)=>point(r,start+degrees*i/segments)).join('L')
}
function marks(count,r,to){
  return Array.from({length:count},(_,i)=>{
    const angle=i*360/count
    return `M${point(r,angle)}L${point(to,angle)}`
  }).join('')
}

function instrument(angle){
  const graduation=Array.from({length:5},(_,i)=>`M-.5 ${-296.5+i*5}v3`).join('')
  const ends=[-90,-54].map(a=>`M${point(320,a)}L${point(334,a)}`).join('')
  return `<defs>
    <radialGradient id="lens-plate" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="400">
      ${plate.map(([radius,color])=>`<stop offset="${radius/400}" stop-color="#${color}"/>`).join('')}
    </radialGradient>
  </defs>
  <circle r="400" fill="url(#lens-plate)"/>
  <g stroke="#ffffff" fill="none" stroke-width="1">
    <path id="waveform-ticks" d="${marks(360,260,292)}" opacity=".1"/>
    <path id="inner-index-ticks" d="${marks(180,236,240)}" opacity=".3"/>
    <path id="outer-rim" d="${arc(310,0,360)}" opacity=".1"/>
    <path id="inner-rim" d="${arc(260,0,360)}" opacity=".2"/>
    <path id="outer-arc-and-endcaps" d="${arc(334,-90,36)}${arc(339,-90,36)}${ends}" opacity=".2"/>
    <path id="chart-registration-marks" d="${graduation}" opacity=".25"/>
  </g>
  <g fill="#262930" font-family="Roboto,Times New Roman,serif" font-size="9">
    <text id="scale-legend" transform="translate(206.32 -285.21) rotate(-90)">10</text>
    <text id="pointer-angle-readout" transform="translate(0 -350) rotate(-90)">${((angle-18)/3.6).toFixed(3)}</text>
  </g>`
}

// Angle here is the timepiece's leading edge, measured clockwise from 12.
// The reference places that edge 18° ahead of the centre of the pointer arc.
function pointer(angle){
  const tips=[-126,-90].map(a=>`M${point(315,a)}L${point(323,a)}`).join('')
  return `<g id="hand" transform="rotate(${angle})" stroke="#dff5ff" fill="none">
    <path id="pointer-arc" d="${arc(319,-126,36)}" opacity=".1"/>
    <path id="pointer-hand" d="M0 -315L0 0" opacity=".2"/>
    <path id="pointer-endpoints" stroke-width="2" d="${tips}M${point(328,72)}L${point(321,72)}"/>
  </g>
  <path d="M-5 0h10M0-5v10" stroke="#fff" stroke-width="2"/>`
}

export function dial(preview,size,firstOut){
  const angle=preview?(firstOut-1)*360/size:60.3792
  const seats=Array.from({length:size},(_,i)=>`<g data-seat="${i+1}" class="seat${preview&&i+1===firstOut?' current':''}"
    transform="translate(${point(198,i*360/size-90)})">
    <text y="10">${i+1}</text><path d="M-13 0h26"/>
  </g>`)
  return `<svg class="dial" xmlns="http://www.w3.org/2000/svg" viewBox="${preview?'-625 -380 1250 760':'-340 -380 680 760'}" aria-hidden="true">
    <style>
      .dial .overlay { font:400 32px "Helvetica Neue","PingFang SC",sans-serif; text-anchor:middle; fill:#fff }
      .dial .seat { fill:#a0a2a5 }
      .dial .seat path { display:none; stroke:#83878d; stroke-width:1.5 }
      .dial .empty { fill:#52555b }
      .dial .empty path { display:block }
      .dial .current,.dial #readout { fill:#fff; text-shadow:0 0 10px rgba(255,255,255,.5) }
      .dial #readout { letter-spacing:9px }
    </style>
    <rect x="-625" y="-380" width="1250" height="760" fill="#060709"/>
    ${instrument(angle)}
    ${pointer(angle)}
    <g class="overlay">
      <g id="seats" opacity="${preview?1:0}">${seats.join('')}</g>
      <g id="readout">
        <text id="who" x="4.5" y="-11">${preview?firstOut+' 号':'七人围成一圈'}</text>
        <text id="what" x="4.5" y="34">${preview?'报 3 出列':'报到三就出列'}</text>
      </g>
    </g>
  </svg>`
}
