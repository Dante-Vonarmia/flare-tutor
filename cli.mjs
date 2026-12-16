#!/usr/bin/env node
import {readFile, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {parseArgs} from 'node:util'
import pkg from './package.json' with {type: 'json'}

const usage = `${pkg.name} ${pkg.version}
  flare-tutor spec auto|bars|draw
  flare-tutor prompt [problem]
  flare-tutor example cards|triangle
  flare-tutor styles
  flare-tutor check input.json [--style ID] [--animation units|continuous]
  flare-tutor render input.json output.html [--style ID] [--animation units|continuous]
  flare-tutor mcp
  flare-tutor --version
  flare-tutor --help

Check validates lesson structure. Review the mathematical reasoning separately.
Animation defaults to the style preset. Use units for supported integer count
problems or continuous for proportional bars.
Render writes a new offline HTML file and refuses to overwrite existing files.`
const print = value => console.log(JSON.stringify(value, null, 2))

async function main([command = '--help', ...args]) {
  const [input] = args
  if (!args.length) {
    if (command === '--help' || command === '-h') return console.log(usage)
    if (command === '--version' || command === '-v') return console.log(pkg.version)
    if (command === 'mcp') return import('./mcp.mjs')
  }
  if (command === 'example' && args.length === 1 && ['cards', 'triangle'].includes(input)) {
    const url = new URL(`./examples/${input}.json`, import.meta.url)
    return print(JSON.parse(await readFile(url, 'utf8')))
  }
  const {teachingSpec, authorSpec, authorPrompt, checkLesson, renderLesson, listStyles} = await import('./index.mjs')
  if (command === 'styles' && !args.length) return print(listStyles())
  if(command==='prompt' && args.length<=1)return console.log(authorPrompt(input))
  if(command==='spec' && args.length===1 && input==='auto')return print(authorSpec())
  if (command === 'spec' && args.length === 1 && ['bars', 'draw'].includes(input)) {
    return print(teachingSpec(input))
  }
  if (command !== 'check' && command !== 'render') throw Error(usage)
  const {positionals, values} = parseArgs({args, allowPositionals: true,
    options: {style: {type: 'string'}, animation: {type: 'string'}}})
  const render = command === 'render'
  if (positionals.length !== (render ? 2 : 1)) throw Error(usage)
  const [source, output] = positionals
  const lesson = JSON.parse(await readFile(source, 'utf8'))
  const {html, ...report} = render ? renderLesson(lesson, values) : checkLesson(lesson, values)
  if (!report.ok) process.exitCode = 1
  else if (render) {
    await writeFile(output, html, {flag: 'wx', mode: 0o600})
    report.path = resolve(output)
  }
  print(report)
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Output already exists. Choose a new path.' : error.message)
  process.exitCode = 1
}
