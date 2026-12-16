// Two questions are required: the paid price and the saving on one item.
// An additional coupon, shipping charge or second reduction changes the model.
const item = /^(?:一本书|书|一件衣服|一件外套|一件商品|某件商品|一套文具|一个书包|一个玩具|一双鞋|一支笔|一台相机|一台电脑|商品|外套|书包)?(?:的)?(?:原价|标价|售价)(?:为|是)?([1-9]\d{1,2})元[，,。]?(?:现|现在)?打\s*([二三四五六七八九][一二三四五六七八九]?|[2-9](?:\.?[0-9])?)折[，,。]?(?:请问)?(?:实际|一共)?(?:实付|需付|应付|要付|需要付|支付|付)(?:了)?多少(?:钱|元)?[？?，,。；;](?:共|一共)?(?:优惠|节省|省下|便宜|省)(?:了)?多少(?:钱|元)?[？?。]?$/
const digits = '零一二三四五六七八九'
const compact = text => typeof text === 'string' && text.length <= 2000 &&
  !/[0-9]\s+[0-9]|[0-9]\s+\.|\.\s+[0-9]/.test(text) ? text.replace(/\s/g,'') : ''

export function parseDiscount(problem) {
  const match = item.exec(compact(problem))
  if (!match) return null
  const price = Number(match[1])
  const text = match[2].replace(/[一二三四五六七八九]/g, c=>digits.indexOf(c)).replace('.','')
  const percent = Number(text.padEnd(2,'0'))
  if (percent<20 || percent>95) return null
  // Keep the exact source span for highlighting, including spaces before 折.
  const rateText = problem.match(/(?:[二三四五六七八九][一二三四五六七八九]?|[2-9](?:\.?[0-9])?)[ \t\u3000\u00a0]{0,8}折/)?.[0]
  if (!rateText || compact(rateText)!==match[2]+'折') return null
  return {price, percent, paid:price*percent/100, saved:price*(100-percent)/100, rateText}
}

function cents(amount){
  const [whole,part=''] = amount.split('.')
  return Number(whole)*100 + Number(part.padEnd(2,'0'))
}

export function checkDiscountAnswer(problem, answer) {
  const facts = parseDiscount(problem)
  if (!facts) return {status:'unverified'}
  const parts = compact(answer).replace(/^(?:答案|答)[:：]/,'').replace(/[。.]$/,'').split(/[，,。；;、]/)
  const values = new Map()
  for (const part of parts) {
    const m = /^(实付|实际要付|实际支付|应付|优惠|节省|省下)(?:了|是|为|[:：])?((?:0|[1-9]\d{0,2})(?:\.\d{1,2})?)元$/.exec(part)
    if (!m) break
    const key = /优惠|节省|省下/.test(m[1]) ? 'saved':'paid'
    values.set(key,cents(m[2]))
  }
  if (parts.length!==2 || values.size!==2)
    return {status:'mismatch',hint:'请按“实付 … 元，优惠 … 元”给出两笔金额，精确到分。'}
  if (values.get('paid')+values.get('saved')!==100*facts.price)
    return {status:'mismatch',hint:'实付金额与优惠金额之和应等于原价。'}
  if (values.get('paid')!==facts.price*facts.percent)
    return {status:'mismatch',hint:'请核对折扣方向。折数决定实付金额占原价的比例。'}
  return {status:'verified'}
}
