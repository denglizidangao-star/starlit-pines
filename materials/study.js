const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const buttons = [...document.querySelectorAll('[data-layer]')]
let layer = 'all'
for (const button of buttons) {
  button.onclick = () => {
    layer = button.dataset.layer
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button))
  }
}

function variation(image, filter, color) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = image.naturalWidth
  const paint = tile.getContext('2d')
  paint.filter = filter
  paint.drawImage(image, 0, 0)
  if (color) {
    paint.filter = 'none'
    paint.globalCompositeOperation = 'multiply'
    paint.fillStyle = color
    paint.fillRect(0, 0, tile.width, tile.height)
    paint.globalCompositeOperation = 'destination-in'
    paint.drawImage(image, 0, 0)
  }
  return tile
}

async function show() {
  const images = [...document.querySelectorAll('.assets img')]
  await Promise.all(images.map(image => image.decode()))
  const pine = [1.05, 1.7, 2.1].map((light,i) =>
    variation(images[0], 'hue-rotate(' + (143+i*14) + 'deg) saturate(.64) brightness('+light+')'))
  const silk = variation(images[1], 'none', '#ffc87f')
  const star = variation(images[2], 'none', '#ffe2b3')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const noise = n => { const k = Math.sin(n * 73.731) * 4385.43; return k-Math.floor(k) }
  function path(u) { return 196 + 53 * Math.sin(u * 7.6 - .7) - u * 51 }
  function frame(ms) {
    const t = reduced.matches ? 1.3 : ms/1000
    ctx.clearRect(0,0,1000,400)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    if (layer === 'all' || layer === 'pine') {
      // Sprigs share a diagonal stem; the lighter tips sit in front of its shadow.
      for (let i=0;i<22;i++) {
        const u=i/22, side=i%2 ? 1 : -1
        const len=255-106*u+noise(i)*41
        ctx.save()
        ctx.translate(100+u*686, 302-u*93+19*Math.sin(u*6))
        ctx.rotate(1.28+side*(.46+noise(i+31)*.4)+.028*Math.sin(t*.65+u*6))
        ctx.drawImage(pine[(i%5===0)?2:i%2],-len*.43,-len,len*.86,len)
        ctx.restore()
      }
    }
    ctx.globalCompositeOperation='lighter'
    if (layer === 'all' || layer === 'silk') {
      for(let j=0;j<160;j++) {
        const u=(j+noise(j)*.55)/160, y=path(u)
        const length=22+(18+noise(j+1)*77)*(.5+.5*Math.sin(u*13))
        ctx.globalAlpha=(.25+.38*noise(j+8))*(.76+.24*Math.cos(t*1.2-u*26))
        ctx.drawImage(silk, 96+u*786, y-7, 2+noise(j)*4,length)
      }
      for(let lane=0;lane<4;lane++) {
        ctx.beginPath()
        for(let i=0;i<=200;i++) {
          const u=i/200, x=98+u*786, y=path(u)+lane*1.9*Math.sin(u*10+t*.15)
          if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y)
        }
        ctx.globalAlpha=lane===0?.84:.31
        ctx.strokeStyle='#fcd59c'
        ctx.lineWidth=lane===0?1.4:.8
        ctx.stroke()
      }
    }
    if(layer==='all'|| layer==='star'|| layer==='silk') {
      for(let i=0;i<9;i++) {
        const u=(i/9+t*.026)%1, x=98+786*u, y=path(u)
        const size=(layer==='star'?20:8)+(i%3===0?15:2)
        ctx.globalAlpha=.35+.6*Math.pow(Math.sin(u*Math.PI),2)
        ctx.drawImage(star,x-size/2,y-size/2,size,size)
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
show().catch(() => canvas.replaceWith(document.createTextNode('素材未能加载，请刷新重试。')))
