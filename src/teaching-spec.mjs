import bars from './bars.json' with {type:'json'}
import draw from './draw.json' with {type:'json'}

export function teachingSpec(layout='bars'){
  if(layout!=='bars' && layout!=='draw')throw new RangeError('Choose bars or draw')
  return structuredClone(layout==='bars'?bars:draw)
}
