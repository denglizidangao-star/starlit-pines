import * as T from 'three'
import { installIcons } from './icons'
import { winter } from './winter'
import { createGalaxy } from './galaxy'
import { connectHands } from './gestures'
import { hangTreeLights } from './treeLights'
import { createWorkshop } from './workshop'
import { connectNeedleControls } from './needlePalette'

installIcons()
const get = <E extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as E
let toastTimer = 0
function notify(message: string) {
  const box = get('toast')
  box.textContent = message
  box.hidden = false
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (box.hidden = true), 4700)
}
const guide = get<HTMLDialogElement>('guide')
get('help').onclick = () => guide.showModal()
get('guide-close').onclick = () => guide.close()
guide.onclick = (e) => {
  if (e.target === guide) {
    const r = guide.getBoundingClientRect()
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      guide.close()
  }
}
get('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('当前浏览器不支持全屏。')
  }
}
function launch() {
  const canvas = get<HTMLCanvasElement>('scene'),
    stage = get('stage'),
    compact =
      matchMedia('(max-width:760px)').matches ||
      (navigator.hardwareConcurrency || 8) <= 4
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  let dpr = Math.min(window.devicePixelRatio, compact ? 1.5 : 1.8)
  renderer.setPixelRatio(dpr)
  renderer.setClearColor(0x000000, 0)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 0.1, 65),
    root = new T.Group()
  scene.add(root)
  const view = new URLSearchParams(location.search).get('view')
  const comparing = view === 'b1'
  const comparison = get('background-study')
  stage.classList.add('bokeh-on')
  if (comparing) {
    comparison.hidden = false
    const choices = comparison.querySelectorAll<HTMLButtonElement>('button')
    for (const choice of choices) choice.onclick = () => {
      stage.classList.toggle('bokeh-on', choice.dataset.bokeh === 'on')
      for (const other of choices) other.setAttribute('aria-pressed', String(choice === other))
    }
  }
  const trial = view === 'workshop'
  const tree = winter(scene, root, compact),
    galaxy = createGalaxy(scene, renderer, compact, view !== 'meteor-study'),
    lights = hangTreeLights(scene, root, renderer, compact),
    workshop = createWorkshop(stage, root, renderer, scene)
  connectNeedleControls(get('palette'))
  let rot = 0,
    rotGoal = 0,
    tilt = 0,
    tiltGoal = 0,
    zoom = trial ? 3.2 : 1,
    zoomGoal = zoom,
    spread = 0,
    mode = false,
    lastInput = -5000
  let distance = 8.9
  const aim = new T.Vector2(), aimGoal = new T.Vector2()
  function resize() {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const breadth = T.MathUtils.clamp(camera.aspect * 1.45, 0.65, 1)
    root.scale.set(breadth, 1, breadth)
    distance = Math.max(8.85, (5.95 * breadth) / camera.aspect)
    camera.position.set(0, 0.94, distance)
    camera.lookAt(0, 0.03, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  resize()
  function modeTo(value: boolean) {
    if (mode === value) return
    if (value && !mode && zoomGoal > 2) changeZoom(1)
    mode = value
    stage.classList.toggle('bokeh-galaxy', mode)
    if (comparing) comparison.hidden = mode
    aimGoal.set(0, 0)
    get('touch-mode').setAttribute('aria-pressed', String(mode))
    get('touch-mode').textContent = mode ? '聚拢成树' : '散开成银河'
    get('scene-hint').textContent = mode ? '左键拖动星流 · 双击右键聚拢' : '双击右键散开'
    get('scene-mode').textContent = mode ? '圣诞银河' : '树形态'
  }
  get('touch-mode').onclick = () => modeTo(!mode)
  canvas.onkeydown = (e) => {
    if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) modeTo(!mode)
  }
  function changeZoom(value: number) {
    zoomGoal = T.MathUtils.clamp(value, 0.66, 9)
    stage.classList.toggle('macro-view', zoomGoal > 2)
    get('zoom-value').textContent = Math.round(zoomGoal * 100) + '%'
    lastInput = performance.now()
  }
  if (trial) document.body.classList.add('workshop')
  changeZoom(zoom)
  if (view === 'galaxy' || view === 'meteor-study') modeTo(true)
  get('macro').onclick = () => {
    modeTo(false)
    rotGoal = tiltGoal = 0
    changeZoom(zoomGoal >= 5.9 ? 1 : 6)
  }
  get('throw-snow').onclick = () => {
    get('controls').hidePopover()
    workshop.throwSnow()
  }
  get('zoom-in').onclick = () => changeZoom(zoomGoal * 1.1)
  get('zoom-out').onclick = () => changeZoom(zoomGoal / 1.1)
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      changeZoom(zoomGoal * Math.exp(-e.deltaY * 0.0012))
    },
    { passive: false },
  )
  const pointers = new Map<number, { x: number; y: number }>()
  type Press = { x: number; y: number; time: number }
  let lastTap: Press | null = null
  let rightHold: (Press & { id: number; dragged: boolean }) | null = null
  function cancelRight() {
    rightHold = lastTap = null
  }
  function cancelPointers() {
    cancelRight()
    pointers.clear()
    aimGoal.set(0, 0)
  }
  function steer(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    aimGoal.set(
      T.MathUtils.clamp(2 * (e.clientX - r.left) / r.width - 1, -1, 1),
      T.MathUtils.clamp(1 - 2 * (e.clientY - r.top) / r.height, -1, 1),
    )
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  window.addEventListener('blur', cancelPointers)
  canvas.addEventListener('lostpointercapture', e => {
    if (rightHold?.id === e.pointerId) cancelRight()
    if (pointers.delete(e.pointerId)) aimGoal.set(0, 0)
  })
  let startX = 0,
    startY = 0,
    moved = false,
    pinchDistance = 0
  const span = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.onpointerdown = (e) => {
    if (e.pointerType === 'mouse' && e.button === 2) {
      if (e.buttons !== 2 || guide.open) { cancelRight(); return }
      e.preventDefault()
      canvas.focus({preventScroll:true})
      canvas.setPointerCapture(e.pointerId)
      rightHold = { x: e.clientX, y: e.clientY, time: e.timeStamp, id: e.pointerId, dragged: false }
      lastInput = performance.now()
      return
    }
    cancelRight()
    if (e.pointerType === 'mouse' && e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    lastInput = performance.now()
    if (pointers.size === 1) {
      startX = e.clientX
      startY = e.clientY
      moved = false
    }
    if (pointers.size === 2) {
      pinchDistance = span()
      moved = true
    }
  }
  canvas.onpointermove = (e) => {
    if (rightHold?.id === e.pointerId) {
      if (e.buttons !== 2) { cancelRight(); return }
      rightHold.dragged ||= Math.hypot(e.clientX - rightHold.x, e.clientY - rightHold.y) > 5
      if (rightHold.dragged) lastTap = null
      lastInput = performance.now()
      return
    }
    const p = pointers.get(e.pointerId)
    if (!p) return
    if (e.pointerType === 'mouse' && e.buttons !== 1) {
      cancelPointers()
      return
    }
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    moved ||= Math.hypot(e.clientX - startX, e.clientY - startY) > 5
    lastInput = performance.now()
    if (pointers.size === 2) {
      const dist = span()
      if (pinchDistance > 4 && dist > 4)
        changeZoom((zoomGoal * dist) / pinchDistance)
      pinchDistance = dist
    } else if (moved && mode && e.pointerType === 'mouse') {
      steer(e)
    } else if (moved) {
      rotGoal += dx * 0.008
      tiltGoal = T.MathUtils.clamp(tiltGoal + dy * 0.003, -0.38, 0.38)
    }
  }
  canvas.onpointerup = (e) => {
    if (rightHold?.id === e.pointerId) {
      const press = rightHold
      rightHold = null
      if (e.button !== 2 || press.dragged || e.timeStamp - press.time > 320 ||
          Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) {
        lastTap = null
        return
      }
      if (lastTap && e.timeStamp - lastTap.time <= 440 &&
          Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) <= 12) {
        lastTap = null
        modeTo(!mode)
      } else lastTap = { x: e.clientX, y: e.clientY, time: e.timeStamp }
      return
    }
    if (!pointers.has(e.pointerId)) return
    pointers.delete(e.pointerId)
    aimGoal.set(0, 0)
  }
  canvas.onpointercancel = (e) => {
    cancelRight()
    aimGoal.set(0, 0)
    moved = true
    pointers.delete(e.pointerId)
  }
  const stopHands = connectHands({
    mode: modeTo,
    rotate: (d) => {
      rotGoal += d
      lastInput = performance.now()
    },
    notify,
  })
  let last = performance.now(),
    anim = 0,
    sceneTime = 0,
    slow = 0,
    samples = 0,
    raf = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function frame(now: number) {
    const raw = (now - last) / 1000,
      dt = Math.min(0.25, raw)
    last = now
    sceneTime += dt
    if (!document.hidden) {
      if (
        !pointers.size && !rightHold &&
        zoomGoal <= 1.7 &&
        !reduced &&
        now - lastInput > 2700
      )
        rotGoal += dt * 0.052
      const lerp = 1 - Math.exp(-dt * 8)
      rot += (rotGoal - rot) * lerp
      tilt += (tiltGoal - tilt) * lerp
      zoom += (zoomGoal - zoom) * lerp
      anim = T.MathUtils.clamp(anim + (mode ? 1 : -1) * dt / 3.2, 0, 1)
      spread = anim * anim * (3 - 2 * anim)
      root.rotation.set(tilt, rot, 0, 'XYZ')
      camera.zoom = zoom * (1 - 0.17 * spread)
      camera.updateProjectionMatrix()
      aim.lerp(aimGoal, 1 - Math.exp(-dt * (pointers.size ? 10 : 3.8)))
      camera.projectionMatrix.elements[8] -= .72 * spread * aim.x
      camera.projectionMatrix.elements[9] -= .72 * spread * aim.y
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      const pixels =
        stage.clientHeight * dpr * 0.5 * camera.projectionMatrix.elements[5]
      tree.update(sceneTime, spread, pixels)
      galaxy.update(dt, spread, !mode, pixels, rot, tilt, camera.aspect, reduced, aim)
      lights.update(sceneTime, spread)
      workshop.update(dt, sceneTime, spread, guide.open || spread > 0.35, reduced)
      renderer.render(scene, camera)
      if (raw > 0.044) slow++
      samples++
      if (samples >= 150) {
        if (slow > 100 && dpr > 1) {
          dpr = Math.max(1, dpr - 0.25)
          renderer.setPixelRatio(dpr)
          resize()
        }
        slow = samples = 0
      }
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    notify('显卡上下文暂时中断，正在等待恢复。')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    galaxy.releaseAtlas()
    resize()
    notify('三维场景已恢复。')
  })
  window.addEventListener('pagehide', (e) => {
    stopHands()
    if (e.persisted) return
    window.removeEventListener('blur', cancelPointers)
    cancelAnimationFrame(raf)
    observer.disconnect()
    galaxy.releaseAtlas()
    lights.dispose()
    workshop.dispose()
    tree.dispose()
    scene.traverse((obj) => {
      const mesh = obj as T.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      if (mesh.material) {
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]
        mats.forEach((m) => m.dispose())
      }
    })
    renderer.dispose()
  })
}
try {
  if (new URLSearchParams(location.search).get('view') === 'jewels') {
    import('./jewels').then(module => module.openCabinet()).catch(error => {
      console.error(error)
      document.body.textContent='试挂素材未能载入，请刷新页面重试。'
    })
  } else launch()
} catch (error) {
  console.error(error)
  if (new URLSearchParams(location.search).get('view') === 'wx') {
    location.replace('./wechat/?card')
  }
  const box = get('toast')
  box.hidden = false
  box.textContent =
    '三维场景未能启动。请使用支持 WebGL 2 的浏览器并启用硬件加速。'
}
