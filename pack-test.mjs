// Test the actual publishable archive outside this repository, without a registry.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import pkg from './package.json' with {type:'json'}
const publicFiles=[
  'package.json','README.md','LICENSE','THIRD_PARTY.txt','CHANGELOG.md',
  'index.mjs','index.d.ts','cli.mjs','mcp.mjs','viewer.css','viewer.js',
  'examples/cards.json','examples/triangle.json'
]
const archive=resolve('artifacts')
mkdirSync(archive,{recursive:true})
const cwd=mkdtempSync(join(tmpdir(),'flare-tutor-test-'))
const env={...process.env,npm_config_offline:'true',npm_config_cache:join(cwd,'cache'),
  npm_config_audit:'false',npm_config_fund:'false',npm_config_ignore_scripts:'true',npm_config_loglevel:'error',
  FLARE_TUTOR_OUTPUT_DIR:join(cwd,'lessons')}
delete env.NODE_PATH
const read=file=>readFileSync(file,'utf8')
const run=(program,args,options={})=>execFileSync(program,args,{encoding:'utf8',env,cwd,...options})
const npm=(args,options)=>process.env.npm_execpath
  ?run(process.execPath,[process.env.npm_execpath,...args],options):run('npm',args,options)
try{
  const [info]=JSON.parse(npm(['pack','--json','--pack-destination',archive],{cwd:process.cwd()}))
  assert.equal(info.name,pkg.name)
  assert.equal(info.version,pkg.version)
  assert.deepEqual(info.files.map(f=>f.path).sort(),publicFiles.sort())
  const file=join(archive,info.filename)
  assert.equal('sha512-'+createHash('sha512').update(readFileSync(file)).digest('base64'),info.integrity)
  writeFileSync(join(cwd,'package.json'),JSON.stringify({name:'clean-consumer',private:true,type:'module'}))
  npm(['install','--offline','--no-audit','--no-fund','--ignore-scripts',file])
  const installed=join(cwd,'node_modules',pkg.name)
  const meta=JSON.parse(read(join(installed,'package.json')))
  assert.equal(meta.license,'MIT')
  assert.ok(!meta.dependencies&&!meta.optionalDependencies&&!meta.peerDependencies)
  for(const item of publicFiles){
    const body=read(join(installed,item))
    assert.doesNotMatch(body,/\/Users\/|\/home\/agent\/|_authToken|npm_[A-Za-z0-9]{30}|BEGIN [A-Z ]*PRIVATE KEY|strategies\.json|feedback\/inbox|catalog\/cases|exam\.json|TUTOR_SPEC_FILE|dihedral3D|prism3D|render_tutorial|search_animations/i,item)
  }
  const cli=(args,opts)=>run(join(cwd,'node_modules','.bin','flare-tutor'),args,opts)
  assert.equal(cli(['--version']).trim(),pkg.version)
  for(const [name,layout] of [['cards','bars'],['triangle','draw']]){
    const input=name+'.json',output=name+'.html'
    const example=cli(['example',name])
    assert.equal(JSON.parse(example).story.layout,layout)
    assert.equal(JSON.parse(cli(['spec',layout])).version,'tutor/1')
    writeFileSync(join(cwd,input),example)
    assert.equal(JSON.parse(cli(['check',input])).ok,true)
    assert.equal(JSON.parse(cli(['render',input,output])).ok,true)
    assert.match(read(join(cwd,output)),/id="tutor-data"/)
    assert.throws(()=>cli(['render',input,output],{stdio:['pipe','pipe','pipe']}),/Output already exists/)
  }
  run(process.execPath,['--input-type=module','-e',
    "import {renderLesson} from '"+pkg.name+"';import data from '"+pkg.name+"/examples/cards.json' with {type:'json'}; if(!renderLesson(data).ok)process.exit(1)"])
  const types=join(cwd,'consumer.mts')
  writeFileSync(types,"import {checkLesson,renderLesson,teachingSpec,type Lesson} from '"+pkg.name+"'\n"+
    "declare const lesson: Lesson\nconst result = renderLesson(lesson,{style:'paper',animation:'units'})\n"+
    "checkLesson(lesson,{animation:'continuous'})\n"+
    "if(result.ok) result.html.toUpperCase()\nelse result.issue.hint.toUpperCase()\ncheckLesson(lesson)\nteachingSpec('bars')\n")
  run(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'--strict','--noEmit','--target','es2022','--module','nodenext',types])
  const presets=JSON.parse(cli(['styles'])).map(p=>p.id)
  assert.ok(presets.includes('paper') && presets.includes('slate'))
  assert.equal(JSON.parse(cli(['render','cards.json','paper.html','--style','paper'])).ok,true)
  assert.match(read(join(cwd,'paper.html')),/data-tutor-style="paper"/)
  const animations=['units','continuous']
  for(const animation of animations){
    const options=['--style','paper','--animation',animation]
    const output='paper-'+animation+'.html'
    assert.equal(JSON.parse(cli(['check','cards.json',...options])).ok,true)
    assert.equal(JSON.parse(cli(['render','cards.json',output,...options])).ok,true)
    const html=read(join(cwd,output))
    assert.match(html,/<html\b[^>]*data-tutor-style="paper"/)
    assert.match(html,new RegExp('<html\\b[^>]*data-animation="'+animation+'"'))
  }
  for(const [source,animation] of [['cards.json','invalid'],['triangle.json','units']]){
    const output='rejected.html'
    assert.throws(()=>cli(['render',source,output,'--animation',animation],{stdio:'pipe'}),
      error=>error.status===1 && JSON.parse(error.stdout).issue.code==='animation')
    assert.ok(!existsSync(join(cwd,output)))
  }
  const exercise=JSON.parse(read(join(cwd,'cards.json')))
  assert.ok(!existsSync(env.FLARE_TUTOR_OUTPUT_DIR))
  const call=(id,name,args)=>({id,method:'tools/call',params:{name,arguments:args}})
  const messages=[
    {id:1,method:'initialize',params:{protocolVersion:'2025-11-25',clientInfo:{name:'local-test',version:'1'},capabilities:{}}},
    {method:'notifications/initialized'}, {id:2,method:'tools/list'},
    call(3,'get_teaching_spec',{layout:'draw'}),call(4,'compile_storyboard',exercise),
    call(5,'compile_storyboard',{...exercise,mode:'render',path:'should-never-write'}),
    call(6,'compile_storyboard',{...exercise,mode:'render'}),
    call(7,'compile_storyboard',{...exercise,problem:'题面不匹配',mode:'render'}),
    call(8,'compile_storyboard',{...exercise,style:'paper',mode:'render'}),
    call(9,'compile_storyboard',{...exercise,style:'invalid',mode:'render'}),
    call(10,'compile_storyboard',{...exercise,style:'paper',animation:'continuous',mode:'render'}),
    call(11,'compile_storyboard',{...exercise,style:'paper',animation:'invalid',mode:'render'}),
    call(12,'compile_storyboard',{...JSON.parse(read(join(cwd,'triangle.json'))),animation:'units'})]
  const input=messages.map(msg=>JSON.stringify({jsonrpc:'2.0',...msg})).join('\n')+'\n'
  const out=cli(['mcp'],{input}).trim().split('\n').map(s=>JSON.parse(s))
  assert.deepEqual(out.map(x=>x.id),[1,2,3,4,5,6,7,8,9,10,11,12])
  assert.equal(out[0].result.serverInfo.name,pkg.name)
  assert.deepEqual(out[1].result.tools.map(t=>t.name),['get_teaching_spec','compile_storyboard'])
  assert.equal(out[2].result.structuredContent.version,'tutor/1')
  assert.equal(out[3].result.structuredContent.ok,true)
  assert.equal(out[4].result.isError,true)
  const {path}=out[5].result.structuredContent
  assert.equal(read(path),read(join(cwd,'cards.html')))
  assert.equal(out[6].result.structuredContent.status,'repair')
  assert.deepEqual(out[1].result.tools[1].inputSchema.properties.style.enum,presets)
  assert.equal(read(out[7].result.structuredContent.path),read(join(cwd,'paper.html')))
  assert.equal(out[8].result.isError,true)
  assert.deepEqual(out[1].result.tools[1].inputSchema.properties.animation.enum,animations)
  assert.equal(read(out[9].result.structuredContent.path),read(join(cwd,'paper-continuous.html')))
  assert.equal(out[10].result.isError,true)
  assert.equal(out[11].result.structuredContent.issue.code,'animation')
  assert.equal(readdirSync(env.FLARE_TUTOR_OUTPUT_DIR).length,3)
  assert.ok(!existsSync(join(cwd,'should-never-write')))
  writeFileSync(join(archive,'manifest.json'),JSON.stringify(info,null,2)+'\n')
  console.log('Verified offline install, ESM, types, CLI, MCP and contents.',info.filename,info.size,'bytes',info.integrity)
} finally {
  rmSync(cwd,{recursive:true,force:true})
}
