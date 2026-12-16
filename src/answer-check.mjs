// Only count exact, named quantities. Unknown wording stays unverified.
// In particular "36 张左右" must never be read as exactly 36 张.
const items = {
  张: ['卡片','卡','贴纸','照片','邮票','明信片','贺卡','画片','纸','奖券','书签'],
  个: ['苹果','橘子','橙子','梨','桃子','气球','球','玩具','糖果','鸡蛋','盒子'],
  颗: ['弹珠','玻璃球','糖','糖果','珠子','星星','棋子'], 本: ['书','图书','故事书','笔记本','练习本'],
  支: ['笔','铅笔','钢笔','圆珠笔'], 枚: ['邮票','硬币','金币','奖牌','棋子'],
  块: ['糖','巧克力','饼干','橡皮'], 朵: ['花','红花'], 粒: ['糖','珠子'],
  只: ['球','气球','兔子','小鸟'], 根: ['铅笔','绳子','小棒'], 片: ['树叶','饼干'], 元: ['钱']
}

function compact(text) {
  if (typeof text !== 'string' || text.length > 2000 || /[0-9０-９]\s+[0-9０-９]/.test(text)) return ''
  return text.replace(/[０-９]/g, c => String(c.charCodeAt(0)-0xff10)).replace(/\s/g,'')
}

function readProblem(problem) {
  const parts = compact(problem).replace(/[?？。.！!]$/,'').split(/[，,。.;；]/)
  if (parts.length !== 3) return null
  const compare = /^(\p{Script=Han}{1,3}|[A-Za-z])比(\p{Script=Han}{1,3}|[A-Za-z])(多|少)了?([1-9]\d{0,3})(\p{Script=Han})(\p{Script=Han}*)$/u.exec(parts[1])
  if (!compare) return null
  const [,a,b,direction,gap,unit,object] = compare
  if (a === b || !Object.hasOwn(items,unit)) return null

  // The names and unit above contain only Han characters or ASCII letters.
  const pair = '(?:'+a+'[和与、]?'+b+'|'+b+'[和与、]?'+a+')'
  const sum = new RegExp('^'+pair+'(两人|两位同学|两个盒子)?(?:一共|总共|合计|共)有?([1-9]\\d{0,3})'+unit+'(.*)$').exec(parts[0])
  if (!sum) return null
  const [,group,count,noun] = sum
  if ((noun && !items[unit].includes(noun)) || (object && object !== noun)) return null
  const subject = group === '两个盒子' ? '每个盒子里?|两个盒子里?' : '两人|他们|她们|两位同学'
  const ask = new RegExp('^(?:请问)?(?:'+subject+'|'+pair+'(?:两人)?)?(?:各|分别)有(?:多少|几)(?:'+unit+'(?:'+noun+')?)?$')
  if (!ask.test(parts[2])) return null

  const total = Number(count), difference = Number(gap)
  const smaller = (total - difference) / 2
  if (smaller <= 0 || !Number.isInteger(smaller)) return null
  const [more,less] = direction === '多' ? [a,b] : [b,a]
  return {noun, values:{more,less,total,difference,unit,larger:smaller+difference,smaller}}
}

export function parseSumDifference(problem) {
  return readProblem(problem)?.values ?? null
}

export function checkAnswer(problem,answer) {
  const parsed = readProblem(problem)
  if (!parsed) return {status:'unverified'}
  const {more,less,total,difference,unit} = parsed.values
  const entry = new RegExp('^('+more+'|'+less+')(?:有|[:：])?([1-9]\\d{0,3})'+unit+'(?:'+parsed.noun+')?$')
  const quantities = new Map()
  const parts = compact(answer).replace(/^(?:答案|答)[:：]/,'').replace(/[。.]$/,'').split(/[，,。.;；、]/)
  const mismatch = hint => ({status:'mismatch',hint})
  for (const part of parts) {
    const match = entry.exec(part)
    if (!match || quantities.has(match[1])) return mismatch('请分别写出两者的姓名、数量和原题单位，每人只写一次。')
    quantities.set(match[1],Number(match[2]))
  }
  if (quantities.size !== 2) return mismatch('答案须同时给出'+more+'和'+less+'各有多少'+unit+'。')
  const high = quantities.get(more), low = quantities.get(less)
  if (high + low !== total) return mismatch('请核对两者的合计数，原题总数为 '+total+' '+unit+'。')
  if (high - low !== difference) return mismatch('请核对比较方向和差额，'+more+'应比'+less+'多 '+difference+' '+unit+'。')
  return {status:'verified'}
}
