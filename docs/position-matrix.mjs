// A step runs between the centers of two neighboring columns. If a
// complete lap ends on the starter, route the last step under the labels.
function stepsTo(distance,size){
  if(size===1)return ''
  const lap=distance===0
  const hops=lap?size-1:distance
  const width=(hops+1)*100
  const arrows=Array.from({length:hops},(_,i)=>
    `<path style="--step:${i}" d="M${70+i*100} 34h60m-10 -7l10 7-10 7"/>`)
  if(lap)arrows.push(`<path style="--step:${hops}" d="M${width-30} 34Q${width-5} 34 ${width-5} 58V73Q${width-5} 97 ${width-29} 97H29Q5 97 5 73V58Q5 34 30 34m-10 -7l10 7-10 7"/>`)
  return `<svg aria-hidden="true" class="route${lap?' lap':''}" style="width:${width}%" viewBox="0 0 ${width} 100" preserveAspectRatio="none">${arrows.join('')}</svg>`
}

// Each row starts at the person who counts first. Keep the seat numbers
// attached to their owners, even when the origin of a round changes.
export function positionMatrix(positions,orders){
  const rows=positions.map((distance,i)=>{
    if(!Number.isInteger(distance)||distance<0||distance>i)throw new RangeError('Position outside group')
    const order=orders[i]
    if(order?.length!==i+1)throw new RangeError('Expected one seat per person')
    const cells=positions.map((_,column)=>{
      if(column>i)return '<td class="vacant" aria-hidden="true"></td>'
      const seat=order[column]
      const selected=column===distance
      return `<td class="${selected?'survivor':'member'}" data-seat="${seat}" aria-label="${seat} 号${column===0?'，起点':''}${selected?'，最后留下':''}">
        ${column===0?stepsTo(distance,order.length):''}
        <svg class="person" viewBox="0 0 10 26" aria-hidden="true">
          <circle cx="5" cy="2.3" r="2.3"/><path d="M0 5.4Q5 8 10 5.4L5 26Z"/>
        </svg>
        <span>${seat}</span>
      </td>`
    }).join('')
    return `<tr data-state="quiet"><th scope="row">${i+1} 人</th>${cells}<td class="outcome">${distance} 步</td></tr>`
  })
  return `<table class="position-matrix" aria-label="每行从报 1 的人开始，数字是座号，最右边是从起点走到最后留下的人所需的步数">
    <thead><tr><th scope="col">人数</th><th scope="col">起点</th><th colspan="${positions.length-1}"></th><th scope="col">步数</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`
}
