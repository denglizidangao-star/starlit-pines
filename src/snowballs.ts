import * as T from 'three'
import { snowballModel } from './ornaments'

const tau = 2 * Math.PI
const noise = (i: number) => {
  const n = Math.sin(12.9898 * i + 17) * 43758.545
  return n - Math.floor(n)
}

// Bake one lit, granular surface. The live animation only transforms this tile.
function packedSnow() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 280
  const ctx = tile.getContext('2d')!
  const pixels = ctx.createImageData(280, 280)
  for (let y = 0; y < 280; y++)
    for (let x = 0; x < 280; x++) {
      const nx = (x - 140) / 132,
        ny = (y - 140) / 132
      const a = Math.atan2(ny, nx),
        edge = 1 + 0.009 * Math.sin(a * 17) + 0.006 * Math.cos(a * 43)
      const r = Math.hypot(nx, ny) / edge
      if (r > 1) continue
      const nz = Math.sqrt(1 - r * r),
        i = (y * 280 + x) * 4
      const light = Math.max(0, -0.52 * nx - 0.58 * ny + 0.59 * nz)
      const grain =
        (noise(i) - 0.5) * 21 +
        (noise(Math.floor(x / 3) + 200 * Math.floor(y / 3)) - 0.5) * 15
      const value = 132 + 114 * light + grain + 5 * Math.sin(nx * 23 + ny * 14)
      pixels.data[i] = value
      pixels.data[i + 1] = value + 8
      pixels.data[i + 2] = value + 19
      pixels.data[i + 3] = Math.min(255, (1 - r) * 24000)
    }
  ctx.putImageData(pixels, 0, 0)
  return tile
}

// Use the same lit 3D snow as the material cabinet. One offscreen render is
// enough because the projectile grows towards the camera without tumbling.
async function renderSnowTile(renderer: T.WebGLRenderer, scene: T.Scene, tile: HTMLCanvasElement, active: () => boolean) {
  const snow = await snowballModel()
  const cleanup = () => snow.traverse(node => {
    if (!(node instanceof T.Mesh)) return
    const mat = node.material as T.MeshStandardMaterial
    mat.map?.dispose()
    mat.normalMap?.dispose()
    mat.dispose()
    node.geometry.dispose()
  })
  if (!active()) { cleanup(); return }
  const still = new T.Scene()
  still.environment = scene.environment
  for (const obj of scene.children) if (obj instanceof T.Light) still.add(obj.clone())
  still.add(snow)
  const camera = new T.OrthographicCamera(-0.49, 0.49, 0.49, -0.49, 0.1, 6)
  camera.position.set(0, -0.08, 2)
  const side = tile.width
  const target = new T.WebGLRenderTarget(side, side, { colorSpace: T.SRGBColorSpace })
  const previous = renderer.getRenderTarget()
  try {
    renderer.setRenderTarget(target)
    renderer.render(still, camera)
    const pixels = new Uint8Array(side * side * 4)
    renderer.readRenderTargetPixels(target, 0, 0, side, side, pixels)
    const ctx = tile.getContext('2d')!, image = ctx.createImageData(side, side)
    for (let row = 0; row < side; row++) {
      const offset = (side - row - 1) * side * 4
      image.data.set(pixels.subarray(offset, offset + side * 4), row * side * 4)
    }
    ctx.putImageData(image, 0, 0)
  } finally {
    renderer.setRenderTarget(previous)
    target.dispose()
    cleanup()
  }
}

export function createSnowballs(stage: HTMLElement, renderer: T.WebGLRenderer, scene: T.Scene) {
  const layer = document.createElement('canvas')
  layer.className = 'snow-impact'
  layer.setAttribute('aria-hidden', 'true')
  stage.append(layer)
  const ctx = layer.getContext('2d')!
  const ball = packedSnow(),
    powder = document.createElement('canvas'),
    mask = new Image()
  powder.width = 0
  let active = true
  renderSnowTile(renderer, scene, ball, () => active).catch(error => console.warn('雪球使用备用雪面', error))
  mask.onload = () => {
    powder.width = mask.width
    powder.height = mask.height
    const brush = powder.getContext('2d')!
    brush.drawImage(mask, 0, 0)
    const ink = brush.getImageData(0, 0, mask.width, mask.height)
    for (let i = 0; i < ink.data.length; i += 4) {
      ink.data[i + 3] = (ink.data[i + 3] * ink.data[i]) / 255
      ink.data[i] = 231
      ink.data[i + 1] = 241
      ink.data[i + 2] = 255
    }
    brush.putImageData(ink, 0, 0)
  }
  mask.src = './workshop/powder.webp'
  const corners: number[] = []
  let last = -1,
    age = -4,
    serial = 0,
    tx = 0.82,
    ty = 0.2,
    width = 0,
    height = 0
  function resize() {
    width = stage.clientWidth
    height = stage.clientHeight
    const ratio = Math.min(window.devicePixelRatio, 1.5)
    layer.width = Math.round(width * ratio)
    layer.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  resize()
  function launch() {
    if (!corners.length) corners.push(0, 1, 2, 3)
    const choices = corners.filter((k) => k !== last)
    const corner = choices[Math.floor(Math.random() * choices.length)]
    corners.splice(corners.indexOf(corner), 1)
    last = corner
    serial++
    const inset = 0.105 + 0.09 * Math.random()
    tx = corner % 2 ? 1 - inset : inset
    ty = corner < 2 ? 0.16 + 0.07 * Math.random() : 0.75 + 0.1 * Math.random()
    age = 0
  }
  function position(t: number) {
    const u = t * t
    return [
      (0.5 + (tx - 0.5) * u) * width,
      (0.48 + (ty - 0.48) * u - 0.07 * Math.sin(Math.PI * t)) * height,
    ]
  }
  const flight = 1.35
  return {
    launch,
    update(dt: number, blocked: boolean, gentle: boolean) {
      if (blocked) {
        if (age >= 0) {
          ctx.clearRect(0, 0, width, height)
          age = -3
        }
        return
      }
      if (age < 0) {
        if (!gentle) {
          age += dt
          if (age >= 0) launch()
        }
        return
      }
      age += dt
      ctx.clearRect(0, 0, width, height)
      const scale = Math.min(width, height),
        u = Math.min(age / flight, 1)
      ctx.save()
      if (age < flight) {
        const [x, y] = position(u),
          r = scale * (0.006 + 0.076 * u ** 4)
        ctx.lineCap = 'round'
        for (let j = 0; j < 32; j++) {
          const f = j / 32,
            t = Math.max(0, u - 0.39 * (1 - f))
          const [ax, ay] = position(t),
            [bx, by] = position(Math.max(0, t + 0.39 / 32))
          ctx.strokeStyle = 'rgba(207,226,255,' + (0.016 + 0.39 * f * f) + ')'
          ctx.lineWidth = Math.max(0.8, r * (0.04 + f * 0.32))
          ctx.beginPath()
          ctx.moveTo(ax, ay)
          ctx.lineTo(bx, by)
          ctx.stroke()
        }
        for (let j = 0; j < 90; j++) {
          const q = noise(j + serial * 13),
            lag = q * 0.45
          if (u < lag) continue
          const [ax, ay] = position(u - lag),
            spread = scale * 0.026 * q * u
          ctx.fillStyle = 'rgba(234,244,255,' + (1 - q) * 0.8 + ')'
          ctx.beginPath()
          ctx.arc(
            ax + (noise(j + 10) - 0.5) * spread * 2,
            ay + (noise(j + 212) - 0.5) * spread * 2,
            0.5 + u * (1 - q) * 1.6,
            0,
            tau,
          )
          ctx.fill()
        }
        ctx.drawImage(ball, x - r, y - r, 2 * r, 2 * r)
      } else {
        const t = age - flight,
          x = width * tx,
          y = height * ty
        // Coarse crumbs follow short ballistic arcs; finer powder blooms and settles.
        for (let j = 0; j < 240; j++) {
          const k = j + serial * 501,
            a = tau * noise(k),
            speed = scale * (0.045 + 0.49 * noise(k + 5))
          const life = 0.48 + 1.45 * noise(k + 4)
          if (t > life) continue
          const d = speed * (1 - Math.exp(-t * 3)) * 0.56
          const px = x + Math.cos(a) * d,
            py = y + Math.sin(a) * d + t * t * scale * 0.062
          const fade = (1 - t / life) ** 1.4
          if (j < 23 && powder.width) {
            const size = scale * (0.09 + 0.15 * t) * (0.44 + noise(k + 29))
            ctx.globalCompositeOperation = 'screen'
            ctx.globalAlpha = fade * 0.53
            ctx.drawImage(powder, px - size / 2, py - size / 2, size, size)
          } else {
            ctx.globalCompositeOperation = 'source-over'
            ctx.globalAlpha = fade
            ctx.fillStyle = j % 4 ? '#e8f1fc' : '#a6bad6'
            ctx.beginPath()
            ctx.arc(
              px,
              py,
              Math.max(
                0.35,
                scale * 0.006 * noise(k + 61) ** 2 * (1 - t / life),
              ),
              0,
              tau,
            )
            ctx.fill()
          }
        }
        if (t > 2) {
          age = -5 - Math.random() * 5
        }
      }
      ctx.restore()
    },
    dispose() {
      active = false
      observer.disconnect()
      layer.remove()
    },
  }
}
