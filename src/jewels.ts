import * as T from 'three'
import { curve, filament, frost, gold, mesh, pendant, snowballModel, toy, wick } from './ornaments'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { winter, radius, bottom, height } from './winter'
import { midNeedleTint } from './needlePalette'
import './jewels.css'

const khronos =
  'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/e124e8d8d7330a5372bc2b4d00d39a4a9d7997ea/Models/'
const kenney = 'https://kenney.nl/assets/holiday-kit'
const pieces = [
  {
    name: '月滴玻璃',
    text: '浅紫吹制玻璃收成一滴水，细肋随角度泛出银边。细金灯丝藏在壳内。',
    source: '珠光材质参考 · Wayfair / Eric Chadwick',
    url: khronos + 'IridescenceLamp',
  },
  {
    name: '冰棱灯',
    text: '六道切面收成尖端，冰蓝色只在厚处积聚。灯芯是一条细长的冷白光。',
    source: '有色玻璃参考 · Wayfair / Eric Chadwick',
    url: khronos + 'GlassHurricaneCandleHolder',
  },
  {
    name: '古铜提灯',
    text: '开窗灯笼配深色铜框和琥珀灯芯。轮廓比玻璃灯厚重，适合零星挂在下层枝头。',
    source: '悬灯原模型 · Kenney，CC0',
    url: kenney,
  },
  {
    name: '木偶与礼盒',
    text: '胡桃夹子穿靛蓝漆木制服，礼盒配紫灰盒身与香槟金缎带。拖动可以看侧面和背面。',
    source: '胡桃夹子与礼盒原模型 · Kenney，CC0',
    url: kenney,
  },
  {
    name: '细霜雪球',
    text: '雪面有细小凹坑和松散的颗粒。冷光落在凸起上，背光一侧透出与松枝呼应的蓝灰。',
    source: 'Snow 02 纹理 · Rob Tuytel / Poly Haven，CC0',
    url: 'https://polyhaven.com/a/snow_02',
  },
]
export async function openCabinet() {
  document.title = '枝头试灯 · Starlit Pines'
  document.body.innerHTML = `<div id="cabinet"><div class="cab-head"><span lang="en">Starlit Pines</span><a href="./?view=canopy">回到圣诞树 ↗</a></div>
  <section class="cab-copy"><h1>枝头试灯</h1><h2></h2><p></p><a id="origin" target="_blank" rel="noopener"></a></section>
  <div class="cab-stage"><canvas aria-label="可拖动旋转的枝头挂饰"></canvas><span id="cab-loading">正在载入松枝与模型…</span></div>
  <div class="cab-foot"><div class="cab-pieces" aria-label="选择试样"></div><div class="cab-actions"><button id="power" aria-pressed="true">熄灯</button><button id="scale-view" aria-pressed="false">看挂在整树上的大小</button></div></div></div>`
  const el = <E extends HTMLElement = HTMLElement>(q: string) =>
    document.querySelector<E>(q)!
  const stage = el('.cab-stage'),
    canvas = el<HTMLCanvasElement>('canvas')
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
  const close = new T.Scene(),
    full = new T.Scene()
  close.background = new T.Color('#101827')
  full.background = new T.Color('#0b111d')
  const generator = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment()
  const env = generator.fromScene(room, 0.035)
  close.environment = full.environment = env.texture
  room.dispose()
  generator.dispose()
  for (const scene of [close, full]) {
    const key = new T.DirectionalLight('#fff1d6', 2.3)
    key.position.set(-3, 5, 4)
    const edge = new T.DirectionalLight('#bcc8ff', 2)
    edge.position.set(2, 1, -2)
    scene.add(new T.HemisphereLight('#dce6ff', '#7c655d', 0.85), key, edge)
  }
  const camera = new T.PerspectiveCamera(33, 1, 0.02, 60)
  const mount = new T.Group()
  close.add(mount)
  const twig = new T.Group()
  close.add(twig)
  const pine = await new T.TextureLoader().loadAsync('./materials/pine.png')
  const plane = new T.PlaneGeometry(1, 1)
  for (let i = 0; i < 31; i++) {
    const u = i / 30,
      a = Math.sin(i * 14.9)
    const mat = new T.ShaderMaterial({
      uniforms: {
        tex: { value: pine },
        tint: {
          value: midNeedleTint().multiplyScalar(.96 + .08 * a),
        },
      },
      side: T.DoubleSide,
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform sampler2D tex;uniform vec3 tint;varying vec2 v;void main(){vec4 s=texture2D(tex,v);if(s.a<.48)discard;gl_FragColor=vec4(tint*(.16+1.65*dot(s.rgb,vec3(.25,.65,.1))),1.);}',
    })
    const sprig = new T.Mesh(plane, mat)
    const len = 0.55 + 0.35 * (1 - u) + 0.14 * a,
      angle = -1.05 + (i % 2 ? 0.54 : -0.64) + 0.16 * a
    sprig.position.set(
      -1.8 + u * 3.55 - Math.sin(angle) * len * 0.5,
      0.64 + 0.14 * Math.sin(u * 4) + Math.cos(angle) * len * 0.5,
      -0.42 + 0.15 * a,
    )
    sprig.rotation.set(0.21 * a, 0, angle)
    sprig.scale.set(len * 0.89, len, 1)
    twig.add(sprig)
  }
  const cord = new T.Group()
  close.add(cord)
  curve(
    cord,
    [
      new T.Vector3(-0.015, 0.665, 0.0),
      new T.Vector3(0.0, 0.74, -0.15),
      new T.Vector3(0.01, 0.78, -0.42),
    ],
    0.006,
    gold,
  )
  const [antique, soldier, parcel] = await Promise.all(
    ['lantern-hanging', 'nutcracker', 'present-a-cube'].map(toy),
  )
  const pair = new T.Group()
  soldier.result.position.x = -0.14
  parcel.result.position.set(0.31, -0.45, 0.12)
  pair.add(soldier.result, parcel.result)
  const snow = await snowballModel()
  const choices = [pendant(false), pendant(true), antique.result, pair, snow]
  const haloTile = document.createElement('canvas')
  haloTile.width = haloTile.height = 96
  const ink = haloTile.getContext('2d')!,
    glow = ink.createRadialGradient(48, 48, 0, 48, 48, 48)
  glow.addColorStop(0, 'rgba(255,255,255,.58)')
  glow.addColorStop(0.23, 'rgba(255,255,255,.24)')
  glow.addColorStop(0.61, 'rgba(255,255,255,.065)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ink.fillStyle = glow
  ink.fillRect(0, 0, 96, 96)
  const tile = new T.CanvasTexture(haloTile)
  const halos = choices.slice(0, 3).map((obj, i) => {
    const mat = new T.SpriteMaterial({
      map: tile,
      color: i === 1 ? '#bedcfc' : '#ffd8a0',
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
    const halo = new T.Sprite(mat)
    halo.position.set(0, -0.13, 0.04)
    halo.scale.setScalar(i === 2 ? 1.18 : 1.42)
    obj.add(halo)
    return mat
  })
  const fullRoot = new T.Group()
  full.add(fullRoot)
  const tree = winter(
    full,
    fullRoot,
    matchMedia('(max-width:700px)').matches,
  )
  const pins = new T.Group()
  fullRoot.add(pins)
  let chosen = 0,
    on = true,
    wide = false,
    yaw = -0.17,
    drag = false,
    lastX = 0,
    time = 0
  const buttons = pieces.map((piece, i) => {
    const btn = document.createElement('button')
    btn.textContent = piece.name
    btn.onclick = () => select(i)
    el('.cab-pieces').append(btn)
    return btn
  })
  function select(i: number) {
    chosen = i
    mount.clear()
    mount.add(choices[i])
    cord.visible = i < 3
    twig.position.y = i >= 3 ? -1.47 : 0
    pins.clear()
    const n = i === 4 ? 1 : i === 3 ? 6 : 17
    for (let k = 0; k < n; k++) {
      const h = 0.09 + (0.75 * (k + 0.5)) / n,
        a = k * 2.4 + 0.53,
        r = radius(h) * 1.13 + 0.1
      const copy = choices[i].clone()
      copy.position.set(r * Math.sin(a), bottom + height * h, r * Math.cos(a))
      copy.scale.setScalar(i === 3 ? 0.21 : 0.17)
      copy.rotation.y = a * 0.42
      pins.add(copy)
    }
    el('h2').textContent = pieces[i].name
    el('.cab-copy p').textContent = pieces[i].text
    const link = el<HTMLAnchorElement>('#origin')
    link.textContent = pieces[i].source + ' ↗'
    link.href = pieces[i].url
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
    el<HTMLButtonElement>('#power').disabled = i >= 3
  }
  el('#power').onclick = () => {
    on = !on
    filament.emissiveIntensity =
      frost.emissiveIntensity =
      wick.emissiveIntensity =
        on ? 1.7 : 0
    antique.lens.emissiveIntensity = on ? 0.14 : 0
    halos.forEach((mat) => (mat.opacity = on ? 1 : 0))
    el('#power').textContent = on ? '熄灯' : '点灯'
    el('#power').setAttribute('aria-pressed', String(on))
  }
  el('#scale-view').onclick = () => {
    wide = !wide
    el('#scale-view').textContent = wide ? '回到材质特写' : '看挂在整树上的大小'
    el('#scale-view').setAttribute('aria-pressed', String(wide))
  }
  select(0)
  el('#cab-loading').remove()
  canvas.onpointerdown = (e) => {
    drag = true
    lastX = e.clientX
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      yaw += (e.clientX - lastX) * 0.012
      lastX = e.clientX
    }
  }
  canvas.onpointerup = canvas.onpointercancel = () => {
    drag = false
  }
  const resize = () => {
    const w = stage.clientWidth,
      h = stage.clientHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  resize()
  let last = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.12)
    last = now
    time += dt
    if (wide) {
      camera.position.set(0, 1, Math.max(10.7, 7 / camera.aspect))
      camera.lookAt(0, 0, 0)
      fullRoot.rotation.y = yaw + 0.11 * time
      tree.update(
        time,
        0,
        stage.clientHeight *
          renderer.getPixelRatio() *
          0.5 *
          camera.projectionMatrix.elements[5],
      )
      renderer.render(full, camera)
    } else {
      camera.position.set(0, 0.05, Math.max(3.65, 2.65 / camera.aspect))
      camera.lookAt(0, 0.13, 0)
      mount.rotation.y = yaw + 0.26 * Math.sin(time * 0.48)
      mount.rotation.z = chosen === 3 ? 0 : 0.026 * Math.sin(time * 0.7)
      renderer.render(close, camera)
    }
  })
  window.addEventListener(
    'pagehide',
    (e) => {
      if (e.persisted) return
      renderer.setAnimationLoop(null)
      observer.disconnect()
      tree.dispose()
      env.dispose()
      renderer.dispose()
    },
    { once: true },
  )
}
