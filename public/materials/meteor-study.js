const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const frame = document.querySelector('iframe')
function hideBackdropControls() {
  const doc = frame.contentDocument
  if (!doc?.querySelector('#stage') || doc.querySelector('#study-crop')) return
  const style = doc.createElement('style')
  style.id = 'study-crop'
  style.textContent = 'header,footer,.intro,.zoom,.stage-meta,#toast{display:none!important}'
  doc.head.append(style)
  canvas.animate([{opacity:0},{opacity:1}], {duration:800, delay:3200, fill:'both'})
}
frame.addEventListener('load', hideBackdropControls)
hideBackdropControls()

// A tapered silver trail and a small hot core share a single additive sprite.
const sprite = document.createElement('canvas')
sprite.width = 240
sprite.height = 32
const brush = sprite.getContext('2d')
const trail = brush.createLinearGradient(0,0,220,0)
trail.addColorStop(0,'rgba(130,160,225,0)')
trail.addColorStop(.55,'rgba(173,201,250,.28)')
trail.addColorStop(.92,'rgba(220,236,255,.85)')
trail.addColorStop(1,'white')
brush.fillStyle = trail
brush.beginPath()
brush.moveTo(0,16)
brush.lineTo(219,13.7)
brush.lineTo(219,18.3)
brush.fill()
const bloom = brush.createRadialGradient(219,16,0,219,16,13)
bloom.addColorStop(0,'#fff')
bloom.addColorStop(.17,'#f6fbff')
bloom.addColorStop(.37,'rgba(201,222,255,.50)')
bloom.addColorStop(1,'rgba(160,197,255,0)')
brush.fillStyle = bloom
brush.fillRect(205,2,28,28)

let width, height, scale, time = 1.1, last = 0
let mode = 'curtain', paused = matchMedia('(prefers-reduced-motion: reduce)').matches
const seeds = Array.from({length:260}, () => ({
  offset:Math.random(), angle:Math.random()*Math.PI*2, depth:Math.random()**2,
  lane:Math.random(), speed:.22+Math.random()*.42,
}))
function streak(x,y,angle,length,thickness,alpha) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.globalAlpha = Math.min(1,alpha)
  ctx.drawImage(sprite,-length,-thickness*.5,length*240/219,thickness)
  ctx.restore()
}
function draw() {
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.clearRect(0,0,width,height)
  ctx.globalCompositeOperation = 'lighter'
  const diagonal = Math.hypot(width,height)
  for (const [i,s] of seeds.entries()) {
    const p = (s.offset + time*s.speed) % 1
    const fade = Math.min(1, p*14, (1-p)*12)
    if (mode === 'radiant') {
      const distance = diagonal * (.016 + p*p*.94)
      const x = width*.57 + Math.cos(s.angle)*distance
      const y = height*.39 + Math.sin(s.angle)*distance
      const near = .55 + s.depth * 1.6
      streak(x,y,s.angle,diagonal*(.006+.21*p*p)*near,4+16*p*near,fade*(.33+.85*p))
    } else {
      const hero = mode === 'fireball' && i % 25 === 0
      const angle = (mode === 'fireball' ? 2.82 : 2.43) + .09*Math.sin(s.angle)
      const x = width*(1.22-p*1.48)
      const y = (s.lane-.35)*height*1.65 + (x-width*.55)*Math.tan(angle)
      const length = diagonal*(hero ? .18 : .014+.089*s.depth)
      streak(x,y,angle,length,hero ? 26 : 3+10*s.depth,fade*(hero ? 1 : .24+.75*s.depth))
      if (hero) {
        for (let k=1; k<=12; k++) {
          const lag = ((k/13+p*.8)%1)
          const offset = Math.sin(k*14+s.angle)*lag*lag*height*.045
          streak(x-Math.cos(angle)*length*lag,y-Math.sin(angle)*length*lag+offset,
            angle-.12*Math.sin(k),length*.11,4,(1-lag)*fade*.82)
        }
      }
    }
  }
}
new ResizeObserver(() => {
  width = canvas.clientWidth
  height = canvas.clientHeight
  scale = Math.min(devicePixelRatio,1.5)
  canvas.width = width*scale
  canvas.height = height*scale
  draw()
}).observe(canvas)
let request = 0
function animate(now) {
  if (last) time += Math.min((now-last)/1000,.08)
  last = now
  draw()
  request = requestAnimationFrame(animate)
}
function playback() {
  cancelAnimationFrame(request)
  last = 0
  document.querySelector('#pause').textContent = paused ? '播放流星' : '暂停流星'
  if (!paused && !document.hidden) request = requestAnimationFrame(animate)
}
document.querySelector('#pause').onclick = () => { paused = !paused; playback() }
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => {
    mode = button.dataset.mode
    for (const choice of document.querySelectorAll('[data-mode]')) {
      const active = choice.dataset.mode === mode
      choice.setAttribute('aria-pressed', String(active))
      document.getElementById(choice.dataset.mode).hidden = !active
    }
    draw()
  }
}
document.addEventListener('visibilitychange',playback)
playback()
