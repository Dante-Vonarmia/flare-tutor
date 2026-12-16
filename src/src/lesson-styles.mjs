// The editor, Node API, local model tools and the offline viewer share these
// trusted presets. Neither CSS nor rendering commands are taken from a story.
const styles = [
  {
    id: 'slate', version: 1, name: '深色板书',
    description: '炭灰底，细线框和薄荷色重点，保留原版板书。',
    board: '#202226', ink: '#dfddd9', accent: '#aaf6d9', formula: '#aaf6d9',
    dim: '#939690', muted: '#51555a', bars: 'outline', animation: 'continuous'
  },
  {
    id: 'paper', version: 2, name: '点阵纸',
    description: '暖色点阵纸。支持的整数和差题逐个计数、分组、拿出和归还，其他题型保留对应图示。',
    board: '#f3e6cc', ink: '#343c35', accent: '#a73c1b', formula: '#164e43',
    dim: '#756c59', muted: '#c2b798', dots: 'rgba(112,87,46,.20)',
    bars: 'solid', base: '#1b554c', focus: '#bf4e28', onBar: '#fffcf4',
    animation: 'units'
  }
].map(style => Object.freeze(style))
export const listStyles=()=>styles.map(({id,version,name,description,animation})=>({id,version,name,description,animation}))
export const lessonStyle=(id='slate')=>styles.find(s=>s.id===id)
export const boardTexture=style=>style.dots?{
  backgroundImage:'radial-gradient(circle at center,'+style.dots+' 0.9px, transparent 1.05px)',
  backgroundSize:'16px 16px'
}:{}
