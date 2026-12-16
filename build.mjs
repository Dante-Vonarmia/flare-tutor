import {readFileSync, writeFileSync, readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {listStyles} from './src/src/lesson-styles.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=path=>readFileSync(path,'utf8')
// Keep the public TypeScript union in sync with the runtime allowlist.
const ids=listStyles().map(s=>s.id)
if(new Set(ids).size!==ids.length || ids.some(id=>!/^[a-z][a-z0-9-]*$/.test(id)))throw Error('Invalid style IDs')
const types=read('index.d.ts')
const union=ids.map(id=>"'"+id+"'").join(' | ')
const updated=types.replace(/^export type StyleId = .+$/m,'export type StyleId = '+union)
if(types!==updated)writeFileSync('index.d.ts',updated)
const options={bundle:true,metafile:true,legalComments:'inline',outdir:'.',charset:'utf8',write:false,
  define:{'process.env.NODE_ENV':'"production"'}}
const node=await build({...options,entryPoints:{index:'src/api.mjs'},platform:'node',format:'esm',
  target:'node22',outExtension:{'.js':'.mjs'}})
const client=await build({...options,entryPoints:{viewer:'src/src/post.jsx'},platform:'browser',minify:true,
  // The fixed lesson theme needs no persistence. Sandboxed previews deny localStorage.
  define:{...options.define,Storage:'undefined'},
  alias:{'article:body':resolve('src/body.jsx')},
  loader:{'.js':'jsx','.woff2':'dataurl'},
  plugins:[{name:'woff2',setup(b){
    b.onLoad({filter:/\.css$/},({path})=>({loader:'css',
      contents:read(path).replace(/(format\((['"]?)woff2\2\))\s*,[^;]+;/g,'$1;')}))
  }}]})
const packages=new Set()
for (const result of [client,node]) {
  for(const path of Object.keys(result.metafile.inputs)){
    const match=path.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)
    if(match)packages.add(match[0])
    else if(!path.startsWith('src/'))throw Error('Unexpected build input '+path)
  }
}
const notices=[read('POMBO.txt')]
for(const dir of [...packages].sort()){
  const pkg=JSON.parse(read(dir+'/package.json'))
  const license=readdirSync(dir).find(f=>/^licen[sc]e(\.(md|txt))?$/i.test(f))
  if(pkg.license!=='MIT'||!license)throw Error('Review third-party terms for '+dir)
  const text=read(dir+'/'+license)
  notices.push(pkg.name+' '+pkg.version+'\n'+text)
  if(pkg.name==='katex')notices.push('KaTeX fonts (https://github.com/KaTeX/katex-fonts)\n'+
    text.replace(/^Copyright.*$/m,'Copyright (c) 2018 Khan Academy'))
}
writeFileSync('THIRD_PARTY.txt',notices.join('\n\n'))
for(const file of [...client.outputFiles,...node.outputFiles])writeFileSync(file.path,file.contents)
console.log('Built offline viewer and Node API with notices for '+packages.size+' dependencies.')
