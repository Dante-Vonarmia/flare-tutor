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

function instrument(){
  const graduation=Array.from({length:5},(_,i)=>`M-.5 ${-296.5+i*5}v3`).join('')
  const ends=[-90,-54].map(a=>`M${point(320,a)}L${point(334,a)}`).join('')
  return `<defs>
    <radialGradient id="lens-plate" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="400">
      ${plate.map(([radius,color])=>`<stop offset="${radius/400}" stop-color="#${color}"/>`).join('')}
    </radialGradient>
  </defs>
  <circle r="400" fill="url(#lens-plate)"/>
  <g stroke="#ffffff" fill="none" stroke-width="1">
    <g opacity=".1"><path id="waveform-ticks" d="${marks(360,260,292)}"/></g>
    <g opacity=".3"><path id="inner-index-ticks" d="${marks(180,236,240)}"/></g>
    <g opacity=".1"><path id="outer-rim" d="${arc(310,0,360)}"/></g>
    <g opacity=".2"><path id="inner-rim" d="${arc(260,0,360)}"/></g>
    <path id="outer-arc-and-endcaps" d="${arc(334,-90,36)}${arc(339,-90,36)}${ends}" opacity=".2"/>
    <path id="chart-registration-marks" d="${graduation}" opacity=".25"/>
  </g>`
}

// Light is reflected only by the existing engraving. A mask keeps every
// graduation stationary even as the light crosses it or changes direction.
function reflections(angle,preview){
  return `<defs>
    <radialGradient id="silver">
      <stop offset="0" stop-color="#fff"/>
      <stop offset=".19" stop-color="#e4f5ff" stop-opacity=".85"/>
      <stop offset=".48" stop-color="#d6e8f9" stop-opacity=".38"/>
      <stop offset="1" stop-color="#cadaed" stop-opacity="0"/>
    </radialGradient>
    <mask id="engraving" maskUnits="userSpaceOnUse" x="-316" y="-316" width="632" height="632">
      <g fill="none" stroke="white" stroke-width="${preview?2:1.5}">
        <use href="#waveform-ticks"/>
        <use href="#inner-index-ticks"/>
        <use href="#inner-rim"/>
        <use href="#outer-rim"/>
      </g>
    </mask>
    <g id="glint" fill="url(#silver)">
      <circle cy="-276" r="71"/>
      <ellipse cy="-309" rx="57" ry="9"/>
    </g>
  </defs>
  <g mask="url(#engraving)">
    <g class="reflection">
      <circle fill="url(#silver)" cy="-278" r="152" opacity=".48"/>
      <circle fill="url(#silver)" cy="272" r="103" opacity=".32"/>
    </g>
    <g id="lighting" transform="rotate(${angle})">
      <g id="wake"><ellipse fill="url(#silver)" cy="-281" rx="126" ry="71" transform="rotate(-17)" opacity=".42"/></g>
      <use href="#glint"/>
      <g class="ripple">
        <g class="wave"><use href="#glint"/></g>
        <g transform="scale(-1 1)"><g class="wave"><use href="#glint"/></g></g>
      </g>
    </g>
  </g>`
}

// Angle here is the timepiece's leading edge, measured clockwise from 12.
// The reference places that edge 18° ahead of the centre of the pointer arc.
function pointer(angle){
  const tips=[-126,-90].map(a=>`M${point(315,a)}L${point(323,a)}`).join('')
  return `<g id="hand" transform="rotate(${angle})" stroke="#dff5ff" fill="none">
    <g fill="url(#silver)" stroke="none">
      <ellipse cy="-284" rx="28" ry="43" opacity=".12"/>
      <circle cy="-319" r="13" opacity=".55"/>
    </g>
    <path id="pointer-arc" d="${arc(319,-126,36)}" opacity=".1"/>
    <path id="pointer-hand" d="M0 -315L0 -226" opacity=".3"/>
    <path id="pointer-endpoints" stroke-width="2" d="${tips}M${point(328,72)}L${point(321,72)}"/>
  </g>`
}

export function dial(preview,size,firstOut){
  const start=preview?firstOut:1
  const angle=(start-1)*360/size
  const seats=Array.from({length:size},(_,i)=>`<g data-seat="${i+1}" class="seat${i+1===start?' current':''}"
    transform="translate(${point(198,i*360/size-90)})">
    <text y="10">${i+1}</text><path d="M-13 0h26"/>
  </g>`)
  return `<svg class="dial" data-phase="${preview?'cover':'intro'}" xmlns="http://www.w3.org/2000/svg" viewBox="${preview?'-625 -380 1250 760':'-340 -380 680 760'}" aria-hidden="true">
    <style>
      .dial .overlay { font:400 32px "Helvetica Neue","PingFang SC",sans-serif; text-anchor:middle; fill:#fff }
      .dial .seat { fill:#a0a2a5 }
      .dial .seat path { display:none; stroke:#83878d; stroke-width:1.5 }
      .dial .empty { fill:#52555b }
      .dial .empty path { display:block }
      .dial .current { fill:#fff; text-shadow:0 0 10px rgba(255,255,255,.5) }
      .dial #readout { font-size:1.08em; letter-spacing:1px; font-variant-numeric:tabular-nums }
      .dial .reflection,.dial .ripple { display:none }
      .dial .reflection,.dial .wave { transform-box:view-box; transform-origin:center }
      .dial[data-phase="moving"] #wake { opacity:1 }
      .dial #wake { opacity:.5 }
      @media (prefers-reduced-motion:no-preference) {
        .dial[data-phase="cover"] .reflection {
          display:block; animation:polish 14s linear infinite
        }
        .dial:is([data-phase="intro"],[data-phase="exit"],[data-phase="winner"]) .ripple { display:block }
        .dial[data-phase="intro"] .wave { animation:trace-rim 1.8s cubic-bezier(.24,.6,.25,1) both }
        .dial[data-phase="exit"] .wave { animation:disperse .86s cubic-bezier(.17,.67,.3,1) both }
        .dial[data-phase="winner"] .wave { animation:trace-rim 1.45s ease-out both }
        @keyframes polish { from { transform:rotate(-48deg) } to { transform:rotate(312deg) } }
        @keyframes trace-rim {
          from { transform:rotate(-180deg); opacity:0 }
          10%,70% { opacity:1 }
          to { transform:rotate(0deg); opacity:0 }
        }
        @keyframes disperse {
          from { transform:rotate(0deg); opacity:1 }
          35% { opacity:.85 }
          to { transform:rotate(64deg); opacity:0 }
        }
      }
    </style>
    <rect x="-625" y="-380" width="1250" height="760" fill="#060709"/>
    ${instrument()}
    ${reflections(angle,preview)}
    ${pointer(angle)}
    <g class="overlay">
      <g id="seats">${seats.join('')}</g>
      <text id="readout" y="12">${preview?firstOut+' 号报 3，出列':'报到 3 出列'}</text>
    </g>
  </svg>`
}
