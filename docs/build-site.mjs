import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {assetLinks} from './asset-links.mjs'
import {buildJosephus,ring} from './josephus.mjs'
import {renderLesson} from '../index.mjs'
import {loadViewerAssets} from '../src/viewer-assets.mjs'

const read=file=>readFileSync(file,'utf8')
const site='artifacts/pages'
const files=new Map()
const home=read('docs/index.html')
const css=read('docs/editor.css')
files.set('editor.css',css)
files.set('cards.svg',read('docs/cards.svg'))
files.set('josephus.svg',ring(true))
files.set('josephus.html',buildJosephus(read('docs/josephus.html')))
const comic=read('docs/comic.html').replace(/src="([a-z]+\.webp)"/g,(_,name)=>
  'src="data:image/webp;base64,'+readFileSync('docs/'+name).toString('base64')+'"')
  .replace(/src="(flyby|catch|dunk)\.mp3"/g,(_,name)=>
    'src="data:audio/mpeg;base64,'+readFileSync('docs/'+name+'.mp3').toString('base64')+'"')
files.set('comic.html',comic)

for(const [name,source,style,animation] of [
  ['triangle','triangle','slate','continuous'],
  ['cards','cards','paper','units'],
  ['cards-lines','cards','slate','continuous']
]){
  const json=read('examples/'+source+'.json')
  const result=renderLesson(JSON.parse(json),{style,animation})
  if(!result.ok)throw Error(result.issue.hint)
  files.set(source+'.json',json)
  files.set(name+'.html',result.html)
}

// Embed precisely the same renderer, notices and script hash in both editors.
const viewer=loadViewerAssets(new URL('../',import.meta.url))
const bundle=await build({
  entryPoints:['docs/generator.mjs'],bundle:true,write:false,minify:true,
  platform:'browser',format:'iife',target:'es2022',charset:'utf8',
  define:{__VIEWER__:JSON.stringify(viewer)}
})
const js=bundle.outputFiles[0].text
files.set('generator.js',js)
const offline=home.replace('<body>','<body class="standalone">')
  .replace(/<nav aria-label="项目链接">[\s\S]*?<\/nav>/,'')
  .replace(/<main [\s\S]*?<\/main>/,'')
  .replace(/<footer>[\s\S]*?<\/footer>/,'')
  .replace(/<a class="offline soft"[\s\S]*?<\/a>/,'')
  .replace('<link rel="stylesheet" href="editor.css">',()=>'<style>'+css+'</style>')
  .replace('<script src="generator.js"></script>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
if(/<(link|img|script|a)\b[^>]* (src|href)=/i.test(offline.split('<script>')[0]) ||
  !offline.includes('<script>') || !offline.includes(css))throw Error('Incomplete offline editor')
files.set('tutor.html',offline)
files.set('index.html',assetLinks(home,files))

// Only deploy known files, even on a machine with other local build artifacts.
mkdirSync(site,{recursive:true})
for(const name of readdirSync(site))if(!files.has(name))throw Error('Unexpected Pages file: '+name)
for(const [file,content] of files)writeFileSync(site+'/'+file,content)
console.log('Built '+files.size+' public files in '+site)
