import {createHash} from 'node:crypto'

// Fingerprint the final UTF-8 bytes, keeping existing filenames valid for shared links.
export function assetLinks(home,files){
  return home.replace(/\b(src|href)="([^"#]+)(#[^"]*)?"/g,(attr,key,path,fragment='')=>{
    if(path.startsWith('https://'))return attr
    if(!files.has(path))throw Error('Broken link: '+path)
    const hash=createHash('sha256').update(files.get(path)).digest('hex').slice(0,16)
    return key+'="'+path+'?h='+hash+fragment+'"'
  })
}
