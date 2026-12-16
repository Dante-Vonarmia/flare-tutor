import {randomUUID} from 'node:crypto'
import {mkdir, mkdtemp, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {createInterface} from 'node:readline'
import pkg from './package.json' with {type: 'json'}
import {teachingSpec, authorSpec, checkLesson, renderLesson, listStyles} from './index.mjs'

const versions = ['2025-11-25', '2025-06-18']
const schema = (properties, required) => ({type: 'object', properties, required, additionalProperties: false})
const tools = [
  {
    name: 'get_teaching_spec',
    description: '获取 tutor/1 的生成说明和 JSON Schema。新题用 auto 自主选方法与图示，bars 为比例条带，draw 为二维作图。',
    inputSchema: schema({layout: {type: 'string', enum: ['auto', 'bars', 'draw'],default:'auto'}}, [])
  },
  {
    name: 'compile_storyboard',
    description: '检查原题与分镜。check 不写文件，render 生成本地静音 HTML 并返回路径。按 issue.step、path 和 hint 修正。通过检查不代表数学证明正确。',
    inputSchema: schema({
      problem: {type: 'string', minLength: 1, maxLength: 2000},
      story: {type: 'object', description: '符合 get_teaching_spec 返回的 schema 的分镜对象'},
      style: {type: 'string', enum: listStyles().map(s => s.id), description: '可选的讲解风格。切换风格时沿用同一份分镜。'},
      animation: {type: 'string', enum: ['units', 'continuous'], description: '省略时随风格选择。units 用于支持的整数和差题，逐个计数和分组。continuous 使用连续比例条。'},
      mode: {type: 'string', enum: ['check', 'render'], default: 'check'}
    }, ['problem', 'story'])
  }
]

// Only the local host can select the output directory. Create it on first successful render.
let directory
async function save(html) {
  if (!directory) {
    const configured = process.env.FLARE_TUTOR_OUTPUT_DIR
    if (configured) {
      await mkdir(configured, {recursive: true, mode: 0o700})
      directory = resolve(configured)
    } else {
      directory = await mkdtemp(join(tmpdir(), 'flare-tutor-'))
    }
  }
  const path = join(directory, randomUUID() + '.html')
  await writeFile(path, html, {flag: 'wx', mode: 0o600})
  return path
}

const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
async function call(tool, args) {
  const {required, properties} = tool.inputSchema
  for (const key of required) if (!Object.hasOwn(args, key)) throw Error('缺少参数 ' + key)
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(properties, key)) throw Error('不支持参数 ' + key)
    const spec = properties[key]
    if (spec.type === 'object') {
      if (!object(value)) throw Error(key + ' 必须是对象')
      continue
    }
    if (typeof value !== 'string' || !value.trim() || (spec.maxLength && value.length > spec.maxLength) ||
        (spec.enum && !spec.enum.includes(value))) {
      throw Error('参数无效 ' + key)
    }
  }
  if (tool.name === 'get_teaching_spec') return !args.layout || args.layout==='auto' ? authorSpec() : teachingSpec(args.layout)
  const {problem, story, mode, style, animation} = args
  if (mode !== 'render') return checkLesson({problem, story}, {style, animation})
  const {html, ...report} = renderLesson({problem, story}, {style, animation})
  if (report.ok) report.path = await save(html)
  return report
}

const fail = (code, message) => ({error: {code, message}})
const text = value => ({type: 'text', text: value})
let state = 'new'
async function dispatch(method, params = {}) {
  if (!object(params)) return fail(-32602, 'params 必须是对象')
  if (method === 'ping') return {result: {}}
  if (method === 'initialize') {
    if (state !== 'new') return fail(-32600, '会话已初始化')
    if (typeof params.protocolVersion !== 'string') return fail(-32602, '缺少协议版本')
    state = 'initializing'
    return {result: {
      protocolVersion: versions.includes(params.protocolVersion) ? params.protocolVersion : versions[0],
      serverInfo: {name: pkg.name, version: pkg.version}, capabilities: {tools: {}}
    }}
  }
  if (state !== 'ready') return fail(-32002, '请先完成 MCP 初始化')
  if (method === 'tools/list') return {result: {tools}}
  if (method !== 'tools/call') return fail(-32601, '未知方法')
  const {name, arguments: args = {}} = params
  const tool = tools.find(t => t.name === name)
  if (!tool || !object(args)) return fail(-32602, '请提供有效工具名称和参数对象')
  try {
    const data = await call(tool, args)
    return {result: {content: [text(JSON.stringify(data))], structuredContent: data}}
  } catch (error) {
    return {result: {isError: true, content: [text(error.message)]}}
  }
}

const send = (id, response) => process.stdout.write(JSON.stringify({jsonrpc: '2.0', id, ...response}) + '\n')
for await (const line of createInterface({input: process.stdin, crlfDelay: Infinity})) {
  let req
  try { req = JSON.parse(line) }
  catch { send(null, fail(-32700, '无效 JSON')); continue }
  if (!object(req) || req.jsonrpc !== '2.0' || typeof req.method !== 'string' ||
      ('id' in req && typeof req.id !== 'string' && !Number.isSafeInteger(req.id))) {
    send(null, fail(-32600, '无效 JSON-RPC 请求'))
    continue
  }
  if (!('id' in req)) {
    if (req.method === 'notifications/initialized' && state === 'initializing') state = 'ready'
    continue
  }
  try { send(req.id, await dispatch(req.method, req.params)) }
  catch { send(req.id, fail(-32603, '本地服务内部错误')) }
}
