// Draw 'back', then the rope, then 'front' to put the fibers between the blades.
export function drawScissors(ctx, x, y, open, scale = 1, layer = 'all') {
  const angle = Math.max(0, Math.min(1, open)) * .275
  function shade(gradient, ...colors) {
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
    return gradient
  }
  function paint(path, fill, rim, width = .6) {
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(path, 'evenodd')
    }
    if (rim) {
      ctx.lineWidth = width
      ctx.strokeStyle = rim
      ctx.stroke(path)
    }
  }

  // Each grip and its opposite cutting edge form one rigid piece.
  function half(side) {
    ctx.save()
    ctx.scale(side, 1)
    ctx.rotate(angle)
    const blade = new Path2D(`M 2 -16 L 7.6 -15 L 4 0 L 3 5 L .3 45
      Q .1 48 -1 46 C -3.7 38 -5 14 -5 1 Q -5 -3 -2 -7 Z`)
    const steel = ctx.createLinearGradient(-4, -8, 5, 43)
    const face = side > 0
      ? shade(steel, '#7f909d', '#f5fbff', '#b0bdc7', '#eef4f7', '#8f9eac')
      : shade(steel, '#485562', '#b3c2d1', '#8796a4', '#d5e2ed', '#748290')
    paint(blade, face, '#37434e', .75)
    // Satin striations run along the spine and fade into the ground bevel.
    const grain = new Path2D(`M -4.1 4 Q -4 24 -1.5 42 M -3.3 2 L -2.4 27
      M -2.5 7 L -1.5 36 M -1.3 5 L -1.2 30 M -.4 12 L -.8 38`)
    paint(grain, null, '#ffffff66', .32)
    const bevel = ctx.createLinearGradient(0, 5, -3, 45)
    paint(new Path2D('M 2.8 4 L .1 45 Q -.3 47 -.8 46 L .2 9 Z'),
      shade(bevel, '#607283', '#b7c5ce', '#778996', '#dce6ee'))
    paint(new Path2D('M 2.7 5 L 0 45'), null, '#f9ffff', .65)
    paint(new Path2D('M -4.6 2 Q -4.4 24 -2.1 37 Q -4.8 26 -4.6 2'), '#ffffffc9')

    const grip = new Path2D(`M .2 -12 C 1 -20 1 -23 .7 -32
      C .1 -45 4 -51 10 -51 C 16 -51 19 -45 19 -36
      C 19 -29 17 -25 12.5 -21 C 9 -18 8 -14 7 -10
      Q 3 -9 .2 -12 Z
      M 5 -35 C 5 -43 7 -46.5 10 -46.5 C 13 -46.5 14.4 -42 14.4 -36
      C 14.4 -29 11.4 -25 8.6 -25 C 5.9 -25 5 -28 5 -35 Z`)
    const rubber = ctx.createLinearGradient(8 - 7 * side, -51, 8 + 6 * side, -12)
    paint(grip, shade(rubber, '#87ecd0', '#3ab59c', '#158775', '#075449'), '#06312d', 1)
    const lip = ctx.createLinearGradient(9 - 7 * side, -48, 9 + 8 * side, -18)
    paint(grip, null, shade(lip, '#b0ffe5', '#6bd9bd', '#218274'), .6)
    const glints = new Path2D(`M 2 -29 C 1 -44 5 -50 11 -50 C 4 -48 3 -42 2 -29
      M 5 -26 C 10 -22 15 -28 15.4 -34 C 15.2 -26 10 -20 5 -26
      M 1.1 -13 L 2 -23 L 2 -12 Z`)
    paint(glints, '#b2ffe688')
    paint(new Path2D('M 5 -32 C 4 -47 14 -52 14.4 -36 C 12 -48 7 -46 5 -32'), '#052926')
    ctx.restore()
  }

  ctx.save()
  ctx.translate(x, y - 26 * scale)
  ctx.scale(scale, scale)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.setLineDash([])
  if (layer !== 'front') half(-1)
  if (layer !== 'back') {
    half(1)
    const rivet = new Path2D()
    rivet.arc(0, 0, 3.55, 0, 2 * Math.PI)
    const brass = ctx.createRadialGradient(-1.2, -1.5, 0, 0, 0, 3.55)
    paint(rivet, shade(brass, '#fff5c9', '#f8c078', '#b66931', '#76401e', '#f6c583'),
      '#47362a', .85)
  }
  ctx.restore()
}
