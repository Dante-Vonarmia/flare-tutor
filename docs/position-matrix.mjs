// Row i is a group of i + 1 people. The highlighted position is zero-based.
// This component owns the drawing only. It never calculates a survivor.
export function positionMatrix(positions){
  const columns=positions.map((_,i)=>`<th scope="col">${i}</th>`).join('')
  const rows=positions.map((selected,i)=>{
    if(!Number.isInteger(selected)||selected<0||selected>i)throw new RangeError('Position outside group')
    const cells=positions.map((_,position)=>{
      const present=position<=i
      const winner=position===selected
      return `<td class="${winner?'survivor':present?'member':'vacant'}" aria-label="${winner?'最后留下':present?'在圈内':'空'}">
        <svg viewBox="0 0 10 26" aria-hidden="true">
          <circle class="pin" cx="5" cy="13" r="2.25"/>
          ${present?'<g class="person"><circle cx="5" cy="2.3" r="2.3"/><path d="M0 5.4Q5 8 10 5.4L5 26Z"/></g>':''}
        </svg>
      </td>`
    }).join('')
    return `<tr data-state="future"><th scope="row">${i+1} 人</th>${cells}<td class="outcome"><span>${selected}</span></td></tr>`
  })
  return `<table class="position-matrix" aria-label="每行代表一种人数，位置从 0 开始，亮起的人是最后留下的人">
    <thead><tr><th scope="col">人数</th>${columns}<th scope="col">留下位置</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>`
}
