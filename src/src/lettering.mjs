// Keep presentation independent of the archived geometry and of model output.
// A small optical space separates a count from its unit, without changing
// decimal points, signs, variable names, or spaces explicitly supplied.
export const spaceUnits=text=>text
  .replace(/([\u3400-\u9fff])(?=[0-9])/gu,'$1\u2009')
  .replace(/([0-9])(?=[\u3400-\u9fff])/gu,'$1\u2009')

export function boardInk({kind,params},shape) {
  const {style:m={},a,b}=shape
  if (shape.kind==='label') {
    const ruler=kind==='discountScale'
    const percent=ruler && /^\d+%$/.test(shape.text)
    // Use the top of the ruler for ticks and reserve a band for its values.
    let position=percent?[a[0],65]:a
    if(ruler && shape.text.startsWith('1% =')) {
      // If the selected portion is narrow, put the unit price on the other
      // side of the dashed divider so no stroke runs through the digits.
      const side=params.savings?-1:1
      const span=(params.savings?100-params.percent:params.percent)*3.36
      if(span<128)position=[a[0]+side*span,a[1]]
    }
    return {...shape, text:spaceUnits(shape.text), a:position,
      style:{...m, size:ruler?17:m.size||15}}
  }
  if(kind==='discountScale' && shape.kind==='line' && m.color==='dim' && !m.dash && a[0]===b[0]){
    const major=b[1]-a[1]>10
    return {...shape,b:[b[0],a[1]+(major?10:4)],style:{...m,width:major?1:.6}}
  }
  if(shape.kind==='rect' && (kind==='constructionPlan'||kind==='discountScale')){
    return {...shape,style:{...m,width:!m.width?m.width:m.color==='mint'?1.45:1.05}}
  }
  return shape
}
