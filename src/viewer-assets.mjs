import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

export function loadViewerAssets(base){
  const asset=name=>readFileSync(new URL(name,base),'utf8')
  const js=asset('./viewer.js').replace(/<\/script/gi,'<\\/script').replace(/\r\n?/g,'\n')
  const hash=createHash('sha256').update(js).digest('base64')
  const csp="default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'"
  const notices=asset('./LICENSE')+'\n'+asset('./THIRD_PARTY.txt')
  return {js,csp,css:asset('./viewer.css'),notices:notices.replaceAll('--','- -')}
}
