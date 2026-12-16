import {sceneFor} from './motion.mjs'
import {shapesFor} from './src/scene-index.mjs'

const intervals = 8
const error = (step, reason) => new Error(`第 ${step} 步：${reason}`)

// sceneFor validates the full plan before returning it. On failure only,
// replay prefixes to identify which action or terminal frame was invalid.
function resolveScene(q) {
  const figure = q.figure || []
  try {
    return sceneFor(q,figure)
  } catch (cause) {
    let step = 1
    for (; step < q.steps.length; step++) {
      let scene = q.scene
      if (Array.isArray(scene?.params?.steps))
        scene = {...scene,params:{...scene.params,steps:scene.params.steps.slice(0,step)}}
      try { sceneFor({...q,scene,steps:q.steps.slice(0,step)},figure) }
      catch { break }
    }
    const reason = cause.message==='图形缺少有效的坐标' ? '终态为空白或图形坐标无效' : cause.message
    throw error(step,reason)
  }
}

// Keep geometric extent, not captions, emphasis, alpha, order or object count.
// Quantize at 1/10 SVG unit so roundoff cannot masquerade as movement.
function sample(scene,p) {
  const marks = new Map()
  let hasText = false
  for (const s of shapesFor(scene,p)) {
    const {kind,a,b,style:m={}} = s
    const points = s.points || (b ? [a,b] : [a])
    const dims = kind==='ellipse' ? [s.rx,s.ry] : kind==='rect' ? [s.width,s.height]
      : kind==='dot' ? [m.r??3.4] : []
    const draw = m.draw??1, opacity = m.opacity??1
    if (!points.every(v=>Array.isArray(v) && v.length===2 && v.every(Number.isFinite)) ||
        !dims.every(n=>Number.isFinite(n) && n>=0) || ![draw,opacity].every(Number.isFinite))
      throw Error(`${kind} 的坐标、尺寸或绘制进度无效`)
    if (draw<.0001 || opacity<.001) continue
    const extent = [...points]
    if (dims.length) {
      const [x,y] = a, [w,h=w] = dims
      if (kind!=='rect') extent.push([x-w,y-h])
      extent.push([x+w,y+h])
    }
    // Ignore slight overhang along a stroke, but not a clipped construction.
    if (extent.some(([x,y])=>x < -3 || x > 403 || y < -3 || y > 251))
      throw Error(`${kind} 超出 400 × 248 画布`)
    if (kind==='label') { hasText ||= Boolean(s.text?.trim()); continue }
    if (kind!=='dot' && m.width===0 && (!m.fill || m.fill==='none' || m.fillOpacity===0)) continue
    if (dims.length ? dims.includes(0) : !points.some(([x,y])=>x!==points[0][0] || y!==points[0][1])) continue
    // A solid edge can be traced over an existing dashed guide.
    const key = kind+(m.dash?'~':':')+points.flat().concat(dims).map(n=>Math.round(n*10)).join(',')
    // SVG dots, filled-only shapes and dashed paths fade instead of drawing.
    const stroke = kind!=='dot' && m.width!==0 && (!m.dash || kind==='line' || kind==='arrow')
    const progress = stroke ? Math.round(1000*Math.min(1,draw)) : 1000
    marks.set(key, Math.max(marks.get(key)??0,progress))
  }
  return {geometry:new Set([...marks].map(([key,t])=>key+'@'+t)),hasText}
}

export function auditMotion(q) {
  if (!Array.isArray(q?.steps) || !q.steps.length) throw error(1,'缺少演示步骤')
  const scene = resolveScene(q)
  if (!scene) throw error(1,'没有可演示的图形或动作')
  let previous, frames = 0
  for (let step=1; step<=q.steps.length; step++) {
    const samples = previous ? [previous] : []
    for (let j=samples.length; j<=intervals; j++) {
      try {
        samples.push(sample(scene,step-1+j/intervals))
        frames++
      } catch (cause) { throw error(step,`第 ${j+1} 帧的${cause.message}`) }
    }
    previous = samples.at(-1)
    if (!previous.geometry.size) throw error(step,previous.hasText?'终态只有文字，没有图形':'终态为空白')
    const ends = new Set([...samples[0].geometry,...previous.geometry])
    const intermediate = samples.slice(1,-1).some(({geometry})=>[...geometry].some(key=>!ends.has(key)))
    if (!intermediate) throw error(step,'缺少几何中间帧，不能只改文字、颜色或透明度')
  }
  return {kind:scene.kind, steps:q.steps.length, frames}
}
