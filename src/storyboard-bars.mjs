// A frame describes the entire board in the problem's units. Only these
// data fields are read. SVG, scripts and arbitrary action objects are not input.
const fields = new Set(['id', 'row', 'start', 'length', 'label', 'hot'])
const textId = id => '@' + id // @ cannot appear in a supplied id
const EPS = 1e-7

function fail(step, detail) {
  throw Object.assign(new Error('第 ' + step + ' 步，' + detail), {step})
}

function readBar(data, step) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(data)) ||
      Reflect.ownKeys(data).some(k => !fields.has(k) || !Object.hasOwn(Object.getOwnPropertyDescriptor(data,k),'value')))
    fail(step, '条块只接受 id、row、start、length、label 和 hot，请去掉其他字段')
  const {id, row, start, length, label = '', hot = false} = data
  if (typeof id !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]{0,23}$/.test(id))
    fail(step, '请给每块取 1 至 24 位的英文名，以字母开头，后面可用字母、数字、短横线和下划线')
  if (!Number.isInteger(row) || row < 1 || row > 3)
    fail(step, id + ' 的行号请填 1、2 或 3')
  if (!Number.isFinite(start) || start < 0 || start > 10000)
    fail(step, id + ' 的起点请填 0 到 10000 之间的数')
  if (!Number.isFinite(length) || length <= 0 || length > 10000 || start+length === start)
    fail(step, id + ' 的长度请填不超过 10000 的正数，过小的量请换用更小的单位')
  if (typeof label !== 'string' || label.length > 22 || /[\u0000-\u001f\u007f\u2028\u2029]|<\/?[a-z][^>]*>/i.test(label))
    fail(step, id + ' 的标签请使用不超过 22 个字符的单行纯文字，不标注时用空字符串')
  if (typeof hot !== 'boolean') fail(step, id + ' 的高亮标记请填 true 或 false')
  return {id,row,start,length,label:label.trim(),hot}
}

// The renderer uses 18-unit centred labels. Allow for CJK fallback,
// optical spacing between a number and its unit, and both dividers.
function requiredWidth(label) {
  if (!label) return 6
  let width = 10
  for (const c of label) {
    if (/[ .,;:'!il|]/.test(c)) width += 6
    else if (/[0-9a-z?+-]/.test(c) && !/[wm]/.test(c)) width += 11.5
    else if (/[A-Z]/.test(c) && !/[MW]/.test(c)) width += 15
    else width += 18
  }
  return width
}

const margins = (a,b) => [a.x2-b.x, b.x2-a.x, a.y2-b.y, b.y2-a.y]

// All moving boxes use the same easing parameter t. Each of the four
// inequalities for a positive-area intersection is linear in t. Intersect
// their valid time ranges to catch even crossings between rendered frames.
function crosses(a0,b0,a1,b1) {
  const from = margins(a0,b0), to = margins(a1,b1)
  let low = 0, high = 1
  for (let i=0;i<4;i++) {
    const a = from[i]-EPS, b = to[i]-EPS
    if (a<=0 && b<=0) return false
    if (a<=0) low = Math.max(low, a/(a-b))
    if (b<=0) high = Math.min(high, a/(a-b))
  }
  return low < high
}

function samePlace(a,b) {
  return a.y === b.y && Math.abs(a.x-b.x)<.5 && Math.abs(a.x2-b.x2)<.5
}

export function layoutBars(frames) {
  if (!Array.isArray(frames) || frames.length<3 || frames.length>64)
    fail(1, '请提供 3 到 64 帧的条块布局')
  const boards = Array.from(frames, (frame,i) => {
    if (!Array.isArray(frame) || !frame.length || frame.length>10)
      fail(i+1,'每帧请保留 1 到 10 个条块')
    const ids = new Set()
    return Array.from(frame, data => {
      const bar = readBar(data,i+1)
      if (ids.has(bar.id)) fail(i+1,bar.id + ' 在同一帧重复，请给不同条块不同的 id')
      ids.add(bar.id)
      return bar
    })
  })
  const bars = boards.flat()
  const lo = Math.min(...bars.map(b=>b.start))
  const hi = Math.max(...bars.map(b=>b.start+b.length))
  const rows = Math.max(...bars.map(b=>b.row))
  const screen = value => 24 + 352*((value-lo)/(hi-lo))
  let previous = new Map()

  const tight=[]
  const result=boards.map((frame,i) => {
    const step = i+1
    const current = new Map(), actions = []
    for (const {id,row,start,length,label,hot} of frame) {
      const x = screen(start), x2 = screen(start+length)
      const y = 124 + 74*(row-(rows+1)/2)
      const box = {kind:'box',id,x,x2,y:y-21,y2:y+21,hot,sync:0}
      const old = previous.get(id)
      // Text changes at the beginning of the transition. It must fit the
      // new rectangle and, when growing, its narrower starting rectangle.
      const space = old ? Math.min(x2-x,old.x2-old.x) : x2-x
      if (space+EPS < 6)fail(step,id+' 在统一比例下太小，请合并相邻小段或缩小整体跨度')
      if (space+EPS < requiredWidth(label))tight.push({step,id,width:Math.floor(space)})
      for (const b of current.values()) {
        if (margins(box,b).every(m=>m>EPS))
          fail(step,id+' 与 '+b.id+' 相互遮挡，请分行或将后一段起点移到前一段终点')
        if (old && previous.has(b.id) && crosses(old,previous.get(b.id),box,b))
          fail(step,id+' 和 '+b.id+' 在移动途中交叉，请分步移动，先借空行错开')
      }
      current.set(id,{...box,label})
      actions.push(box)
      if (label) actions.push({kind:'label',id:textId(id),x:(x+x2)/2,y,x2:0,y2:0,text:label,hot,sync:0})
    }
    // Ignore order, colours and names. A removal alone only fades out in
    // constructionPlan, so it cannot provide a new geometric intermediate.
    const oldBoxes = [...previous.values()]
    if ([...current.values()].every(a=>oldBoxes.some(b=>samePlace(a,b))))
      fail(step,'缺少实质几何变化，请移动条块、改变长度或增加一段，不能只改标签、高亮或擦除')
    for (const [id,old] of previous) {
      if (!current.has(id)) actions.push({kind:'erase',id,sync:0})
      if (old.label && !current.get(id)?.label) actions.push({kind:'erase',id:textId(id),sync:0})
    }
    previous = current
    return actions
  })
  if(tight.length){
    const list=tight.slice(0,10).map(t=>'第 '+t.step+' 步 '+t.id+' 可用宽度 '+t.width).join('，')
    fail(tight[0].step,'标签挤不下，请按统一比例缩短标签或留空。'+list+(tight.length>10?' 等共 '+tight.length+' 处':'')+'。')
  }
  return result
}
