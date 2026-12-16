// Orthographic cross sections of three twisted plies. The texture is made
// once per viewer, in material coordinates. Cuts sample the same fibers.
export const lengthPx=324, heightPx=36, supersample=4
let cached
export function ropeTexture(){
  if(cached)return cached
  const ss=supersample,w=lengthPx*ss,h=heightPx*ss
  const cloth=document.createElement('canvas')
  cloth.width=w;cloth.height=h
  const g=cloth.getContext('2d')
  const image=g.createImageData(w,h),pixels=image.data
  const {sin,cos,sqrt,atan2,PI,abs,max,min}=Math
  let seed=3091632
  function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  const plies=[0,1,2].map(i=>({angle:i*PI*2/3,shade:[.97,1.025,1][i]}))
  const spin=x=>-x*.101 + .042*sin(x*.152) + .033*cos(x*.31)
  const offset=x=>.28*sin(x*.19)+.10*cos(x*.52)
  for(let i=0;i<w;i++){
    const x=(i+.5)/ss, angle=spin(x)
    for(const s of plies){
      const t=angle+s.angle
      s.y=4.46*sin(t)
      s.z=4.46*cos(t)
      s.radius=6.57+.15*sin(.86*x+s.angle)+.08*cos(2.56*x+s.angle)
    }
    for(let j=0;j<h;j++){
      const y=(j+.5)/ss-heightPx/2-offset(x)
      let front=-16,second=-16,top,dy,dz
      for(const s of plies){
        const d=y-s.y,r=s.radius*s.radius-d*d
        if(r<=0)continue
        const b=sqrt(r),depth=s.z+b
        if(depth>front){second=front;front=depth;top=s;dy=d;dz=b}
        else if(depth>second)second=depth
      }
      if(!top)continue
      const angleOnPly=atan2(dy,dz)
      // Fine yarn turns in the opposite direction to the three larger strands.
      const phi=angleOnPly-.11*x+.048*sin(x*.36+top.angle+angleOnPly*3)
      const thin=phi*119+.86*sin(phi*14+x*.19)+.5*cos(.9*x+dy)
      const braid=phi*23+.24*sin(phi*5+.4*x)
      let nx=.101*(top.z*dy-top.y*dz),ny=dy+.41*y,nz=dz+.22*front
      const yarn=.08*sin(braid)+.06*sin(thin)
      nx+=yarn*nz;ny+=yarn*nz
      const norm=sqrt(nx*nx+ny*ny+nz*nz)
      const diffuse=max(0,(-.32*nx-.67*ny+.67*nz)/norm)
      const shine=max(0,(-.14*nx-.43*ny+.89*nz)/norm)**9
      const groove=.59+.41*min(1,(front-second)/4.6)
      const ambient=.83+.17*min(1,max(0,(front+2)/8))
      const thread=.971+.042*cos(braid)+.044*sin(thin)+.034*sin(phi*57+top.angle*11)
                           +.036*sin(braid*2.29)+.10*(rnd()-.5)
      const light=(.41+.66*diffuse)*ambient*thread*top.shade*groove
      const sparkle=shine*(14+17*cos(thin))
      const n=4*(j*w+i)
      pixels[n]=228*light+sparkle
      pixels[n+1]=177*light+sparkle+18*(light-.65)
      pixels[n+2]=111*light+sparkle+31*(light-.58)
      pixels[n+3]=255
    }
  }
  g.putImageData(image,0,0)
  g.scale(ss,ss)
  g.lineCap='round'
  // Loose flax fibers interrupt the silhouette. The fixed seed avoids shimmer.
  for(let i=0;i<780;i++){
    const x=rnd()*lengthPx, side=rnd()<.5?-1:1
    const y=heightPx/2+offset(x)+side*(7.1+rnd()*2.6)
    const dx=.8+rnd()*5.6
    g.beginPath();g.moveTo(x,y)
    g.quadraticCurveTo(x+dx*.55,y+side*(1.5+rnd()*3.2),x+dx,y+side*(rnd()-.3)*3)
    g.lineWidth=.13+.24*rnd()
    g.strokeStyle=side<0?'rgba(255,223,168,.47)':'rgba(180,135,84,.4)'
    g.stroke()
  }
  cached=cloth
  return cloth
}

export function drawEnd(ctx,x,y,side,cut){
  // Visible cross-section with uneven strand ends and a few unraveled fibers.
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(side,1)
  const g=ctx.createLinearGradient(0,-9.7,0,9.7)
  g.addColorStop(0,'#d3a968')
  g.addColorStop(.35,'#b6894a')
  g.addColorStop(1,'#634225')
  ctx.fillStyle=g
  ctx.beginPath();ctx.ellipse(-.6,0,1.65,9.35,0,0,Math.PI*2);ctx.fill()
  for(let i=0;i<54;i++){
    const v=Math.sin(i*79.34),d=Math.cos(i*12.321)
    const h=(i/53-.5)*18
    const l=cut?1.8+v*1.25+(i%11===0?2.5:0):.5+.52*v
    ctx.strokeStyle=['#74512e','#ecc88d','#ab7c48','#be955f','#e9b974'][i%5]
    ctx.globalAlpha=.66+.22*d
    ctx.lineWidth=.24+.4*absSin(i)
    ctx.beginPath();ctx.moveTo(-2.5,h+d)
    ctx.quadraticCurveTo(0,h,l,h+(cut?1.45:.4)*d)
    ctx.stroke()
  }
  ctx.restore()
}
function absSin(i){return Math.abs(Math.sin(i*6.4))}
