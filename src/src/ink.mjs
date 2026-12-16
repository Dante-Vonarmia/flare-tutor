// Canvas coordinates are shared by all constructions. Data only, no DOM or clocks.
export const clamp = x => Math.max(0, Math.min(1, x))
export function phase(p, start = 0, end = 1) {
  const t = start === end ? Number(p>=end) : clamp((p-start)/(end-start))
  return t*t*(3-2*t)
}
export const mix = (a,b,t) => a + (b-a)*t
export const lerp = (a,b,t) => [mix(a[0],b[0],t),mix(a[1],b[1],t)]
export const line = (a,b,style={}) => ({kind:'line',a,b,style})
export const arrow = (a,b,style={}) => ({kind:'arrow',a,b,style})
export const dot = (a,style={}) => ({kind:'dot',a,style})
export const circle = (a,r,style={}) => ellipse(a,r,r,style)
export const ellipse = (a,rx,ry,style={}) => ({kind:'ellipse',a,rx,ry,style})
export const rect = (x,y,width,height,style={}) => ({kind:'rect',a:[x,y],width,height,style})
export const poly = (points,style={}) => ({kind:'poly',points,style})
export const polygon = (points,style={}) => ({kind:'polygon',points,style})
export const label = (a,text,style={}) => ({kind:'label',a,text:String(text),style})
