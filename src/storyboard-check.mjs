// Reduce every signed fraction so no operand can grow without bound.
const limit = 1n << 1024n
function fraction(n,d) {
  if (!d) throw Error('除数不能为零，请检查除号后的算式')
  if (d<0n) { n = -n; d = -d }
  let a = n<0n ? -n : n, b = d
  while (b) [a,b] = [b,a%b]
  n /= a
  d /= a
  if (n<=-limit || n>=limit || d>=limit) throw Error('中间数值过大，请先约分或拆成几步验算')
  return [n,d]
}

function calculate([a,b], op, [c,d]) {
  switch (op) {
    case '+': return fraction(a*d+b*c,b*d)
    case '-': return fraction(a*d-b*c,b*d)
    case '*': return fraction(a*c,b*d)
    case '/': return fraction(a*d,b*c)
  }
}

function parse(side) {
  // Tokenize before skipping whitespace so "1 2" never becomes "12".
  const tokens = side.match(/\d+(?:\.\d+)?|\S/gu) || []
  if (tokens.includes('.')) throw Error('小数格式有误，请按 0.5 的形式书写')
  if (tokens.some(t=>!/^\d/.test(t) && !'()+-*/'.includes(t)))
    throw Error('只支持数字、括号和四则运算，请去掉变量、单位及其他符号')

  // Postfix notation preserves grouping and operand order but ignores
  // redundant parentheses, spaces and different spellings of a number.
  const trace = []
  let i = 0, operations = 0
  function operand(depth) {
    const negative = tokens[i]==='-'
    if (negative || tokens[i]==='+') i++
    const token = tokens[i++]
    let value
    if (token==='(') {
      if (depth>=20) throw Error('括号嵌套过深，请拆成几步验算')
      value = expression(0,depth+1)
      if (tokens[i++]!==')') throw Error('括号内算式不完整，请检查运算符和右括号')
    } else {
      if (!token || !/^\d/.test(token)) throw Error('缺少数字，请补全运算符两侧的算式')
      const [whole, decimal=''] = token.split('.')
      if (whole.length+decimal.length>48) throw Error('单个数超过 48 位，请缩短数字')
      value = fraction(BigInt(whole+decimal),10n**BigInt(decimal.length))
      trace.push(value.join(':'))
    }
    if (!negative) return value
    trace.push('neg')
    return [-value[0],value[1]]
  }

  function expression(level,depth) {
    if (level===2) return operand(depth)
    const operators = level===0 ? '+-' : '*/'
    let left = expression(level+1,depth)
    while (i<tokens.length && operators.includes(tokens[i])) {
      const op = tokens[i++]
      left = calculate(left,op,expression(level+1,depth))
      trace.push(op)
      operations++
    }
    return left
  }

  const [n,d] = expression(0,0)
  if (i!==tokens.length) throw Error('算式有多余内容，请检查括号并显式写出运算符')
  return {n,d,operations,trace:trace.join(' ')}
}

export function checkEquation(equation) {
  if (typeof equation!=='string') throw Error('请输入完整等式，例如 12+3=15')
  if (equation.length>512) throw Error('等式超过 512 个字符，请拆成几步验算')
  const sides = equation
    .replace(/[０-９（）＋－＊／．＝]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0))
    .replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').split('=')
  if (sides.length!==2 || sides.some(s=>!s.trim())) throw Error('请只写一个等号，并补全左右两边')
  const [a,b] = sides.map(parse)
  if (!a.operations && !b.operations) throw Error('至少一边要有实际的四则运算，请写出计算过程')
  if (a.trace===b.trace) throw Error('等号两边算式相同，请在另一边写结果或不同的验算式')
  if (a.n!==b.n || a.d!==b.d) throw Error('等式左右不相等，请核对运算顺序和精确结果')
  return true
}
