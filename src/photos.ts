import * as T from 'three'
import { bottom, height, radius, cloudTarget } from './winter'

const vertex = `
 attribute vec3 cell;attribute vec3 pigment;attribute vec3 origin;
 uniform vec2 pitch;uniform float assembly;varying vec3 rgb;varying vec2 localCell;
 void main(){
  vec3 point=mix(origin,cell,assembly);
  point.xy+=position.xy*pitch;localCell=position.xy;
  rgb=pigment;gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
 }`
const fragment = `varying vec3 rgb;varying vec2 localCell;
void main(){vec2 edge=.5-abs(localCell);vec2 aa=max(fwidth(localCell),vec2(.0001));
 vec2 rim=1.-smoothstep(vec2(0.),aa*.65+vec2(.018),edge);
 float grid=max(rim.x,rim.y)*(1.-smoothstep(.15,.9,min(aa.x,aa.y)));
 gl_FragColor=vec4(rgb*(1.-.22*grid),1.);}`
interface Photo {
  name: string
  source: HTMLCanvasElement
  thumb: HTMLButtonElement
  mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  home: T.Vector3
  away: T.Vector3
  width: number
  height: number
  born: number
  focus: number
  phase: number
  highDetail: boolean
}
const temp = new T.Vector3(),
  orbitAxis = new T.Vector3(0, 1, 0),
  front = new T.Vector3(),
  point = new T.Vector3()
const ease = (t: number) => t * t * (3 - 2 * t)
export function createGallery(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  stage: HTMLElement,
  compact: boolean,
  notify: (s: string) => void,
) {
  const photos: Photo[] = []
  let selected: Photo | null = null,
    detail = 72,
    slot = 0,
    epoch = 0
  const bar = document.querySelector<HTMLElement>('#focus-bar')!,
    nameEl = document.querySelector('#focus-name')!
  const counter = document.querySelector('#photo-count')!,
    library = document.querySelector<HTMLElement>('#library')!,
    thumbs = document.querySelector('#thumbs')!
  const shade = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'uniform float alpha;void main(){gl_FragColor=vec4(.018,.032,.051,alpha);}',
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { alpha: { value: 0 } },
    }),
  )
  shade.frustumCulled = false
  shade.renderOrder = 8
  shade.visible = false
  scene.add(shade)
  function rebuild(p: Photo) {
    const ratio = p.source.width / p.source.height
    const desired = p.highDetail ? 52 + detail * 1.9 : 28 + detail * 0.3
    const budget = (compact ? 75000 : 190000) / Math.max(1, photos.length)
    const maxSide = Math.min(
      desired,
      Math.sqrt(budget * Math.max(ratio, 1 / ratio)),
    )
    const w = Math.max(1, Math.round(maxSide * Math.min(1, ratio))),
      h = Math.max(1, Math.round(maxSide * Math.min(1, 1 / ratio)))
    const sample = document.createElement('canvas')
    sample.width = w
    sample.height = h
    const ctx = sample.getContext('2d', { willReadFrequently: true })!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(p.source, 0, 0, w, h)
    const bytes = ctx.getImageData(0, 0, w, h).data,
      cells: number[] = [],
      colors: number[] = [],
      origins: number[] = []
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const j = (y * w + x) * 4
        if (bytes[j + 3] < 48) continue
        cells.push(
          ((x + 0.5) / w - 0.5) * p.width,
          (0.5 - (y + 0.5) / h) * p.height,
          0,
        )
        colors.push(bytes[j] / 255, bytes[j + 1] / 255, bytes[j + 2] / 255)
        origins.push(
          (Math.random() - 0.5) * 2.3,
          (Math.random() - 0.5) * 1.9,
          (Math.random() - 0.5) * 1.3,
        )
      }
    const g = new T.InstancedBufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
        3,
      ),
    )
    g.setIndex([0, 1, 2, 0, 2, 3])
    for (const [key, data] of [
      ['cell', cells],
      ['pigment', colors],
      ['origin', origins],
    ] as const)
      g.setAttribute(
        key,
        new T.InstancedBufferAttribute(new Float32Array(data), 3),
      )
    g.instanceCount = cells.length / 3
    p.mesh.geometry.dispose()
    p.mesh.geometry = g
    p.mesh.material.uniforms.pitch.value.set(p.width / w, p.height / h)
  }
  function focus(p: Photo | null) {
    selected = p
    if (p) document.querySelector<HTMLElement>('#controls:popover-open')?.hidePopover()
    bar.hidden = !p
    nameEl.textContent = p?.name || ''
    stage.classList.toggle('focused', p !== null)
    if (p && !p.highDetail) {
      p.highDetail = true
      rebuild(p)
    }
  }
  function info() {
    counter.textContent = photos.length + ' 张'
    library.hidden = photos.length === 0
  }
  function remove(p: Photo) {
    if (selected === p) focus(null)
    scene.remove(p.mesh)
    p.mesh.geometry.dispose()
    p.mesh.material.dispose()
    p.thumb.remove()
    p.source.width = p.source.height = 1
    photos.splice(photos.indexOf(p), 1)
    info()
  }
  async function read(file: File) {
    const url = URL.createObjectURL(file),
      img = new Image()
    try {
      img.src = url
      await img.decode()
      const source = document.createElement('canvas'),
        k = Math.min(1, 320 / Math.max(img.naturalWidth, img.naturalHeight))
      source.width = Math.max(1, Math.round(img.naturalWidth * k))
      source.height = Math.max(1, Math.round(img.naturalHeight * k))
      const ctx = source.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, source.width, source.height)
      return source
    } finally {
      img.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }
  async function add(files: File[], turn: number) {
    let failed = 0,
      added = 0,
      overflow = false
    for (const file of files) {
      if (turn !== epoch) return
      if (photos.length >= 24) {
        overflow = true
        break
      }
      try {
        const source = await read(file)
        if (turn !== epoch) return
        const ratio = source.width / source.height,
          index = slot++,
          h = 0.14 + ((index * 0.382 + 0.24) % 1) * 0.64,
          a = index * 2.39996 + 0.32,
          r = radius(h) * 1.1 + 0.39
        const mesh = new T.Mesh(
          new T.InstancedBufferGeometry(),
          new T.ShaderMaterial({
            vertexShader: vertex,
            fragmentShader: fragment,
            transparent: true,
            side: T.DoubleSide,
            uniforms: {
              pitch: { value: new T.Vector2() },
              assembly: { value: 0 },
            },
          }),
        )
        mesh.frustumCulled = false
        const thumb = document.createElement('button'),
          img = document.createElement('img')
        thumb.title = file.name
        thumb.setAttribute('aria-label', '查看 ' + file.name)
        img.alt = ''
        img.src = source.toDataURL('image/png')
        thumb.append(img)
        const p: Photo = {
          name: file.name,
          source,
          mesh,
          thumb,
          home: new T.Vector3(
            Math.sin(a) * r,
            bottom + h * height,
            Math.cos(a) * r,
          ),
          away: cloudTarget(),
          width: 0.55 * Math.min(1, ratio),
          height: 0.55 * Math.min(1, 1 / ratio),
          born: performance.now() / 1000,
          focus: 0,
          phase: index * 2.4,
          highDetail: false,
        }
        photos.push(p)
        rebuild(p)
        scene.add(mesh)
        thumb.onclick = () => focus(p)
        thumbs.append(thumb)
        added++
        info()
        await new Promise<void>((r) => requestAnimationFrame(() => r()))
      } catch {
        failed++
      }
    }
    if (turn !== epoch) return
    photos.forEach(rebuild)
    notify(
      [
        added ? '已挂上 ' + added + ' 张粒子照片' : '',
        failed ? failed + ' 张图片无法解码' : '',
        overflow ? '最多可添加 24 张照片' : '',
      ]
        .filter(Boolean)
        .join(' · '),
    )
  }
  let queue = Promise.resolve()
  const enqueue = (files: File[]) => {
    const turn = epoch
    queue = queue
      .then(() => add(files, turn))
      .catch(() => notify('图片处理失败，请重新选择图片。'))
  }
  function update(
    now: number,
    dt: number,
    treeMatrix: T.Matrix4,
    spread: number,
  ) {
    let alpha = 0
    const dist = 3,
      viewHeight =
        (2 * dist * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) /
        camera.zoom
    // Inverse projection keeps the focused image centered even with an off-axis tree composition.
    front.set(0, 0, 0).unproject(camera).sub(camera.position)
    const fwd = camera.getWorldDirection(point)
    front.multiplyScalar(dist / front.dot(fwd)).add(camera.position)
    for (const p of photos) {
      const factor = 1 - Math.exp(-dt * 6)
      p.focus += ((selected === p ? 1 : 0) - p.focus) * factor
      if (p !== selected && p.highDetail && p.focus < 0.01) {
        p.highDetail = false
        rebuild(p)
      }
      const f = ease(p.focus)
      alpha = Math.max(alpha, f)
      const orbit = (now - p.born) * (.14 + .035 * Math.cos(p.phase))
      temp.copy(p.home).applyAxisAngle(orbitAxis, orbit)
      temp.y += .09 * Math.sin(orbit + p.phase)
      temp.lerp(p.away, spread)
      temp.y += Math.sin(now * 1.25 + p.phase) * 0.036
      temp.applyMatrix4(treeMatrix)
      p.mesh.position.lerpVectors(temp, front, f)
      p.mesh.quaternion.copy(camera.quaternion)
      p.mesh.rotateZ(Math.sin(now * 0.8 + p.phase) * 0.039 * (1 - f))
      const scale = Math.min(
        (viewHeight * 0.67) / p.height,
        (viewHeight * camera.aspect * 0.76) / p.width,
      )
      p.mesh.scale.setScalar(1 + (scale - 1) * f)
      p.mesh.renderOrder = p.focus > 0.008 ? 10 : temp.z < 0 ? -2 : 3
      p.mesh.material.depthTest = p.focus < 0.008
      p.mesh.material.uniforms.assembly.value = ease(
        Math.min(1, Math.max(0, (now - p.born) / 1.05)),
      )
    }
    shade.visible = alpha > 0.005
    shade.material.uniforms.alpha.value = alpha * 0.88
  }
  function hit(x: number, y: number, extra: number) {
    let nearest: Photo | null = null,
      best = Infinity
    for (const p of photos) {
      p.mesh.updateWorldMatrix(true, false)
      const toScreen = (a: number, b: number) => {
        const pos = new T.Vector3(a, b, 0)
          .applyMatrix4(p.mesh.matrixWorld)
          .project(camera)
        return [
          ((pos.x + 1) * stage.clientWidth) / 2,
          ((1 - pos.y) * stage.clientHeight) / 2,
        ]
      }
      const c = toScreen(0, 0),
        corner = toScreen(p.width / 2, p.height / 2)
      const dx = Math.abs(x - c[0]),
        dy = Math.abs(y - c[1])
      if (
        dx > Math.abs(corner[0] - c[0]) + extra ||
        dy > Math.abs(corner[1] - c[1]) + extra
      )
        continue
      const score = Math.hypot(dx, dy) + (p.mesh.position.z < -0.15 ? 24 : 0)
      if (score < best) {
        nearest = p
        best = score
      }
    }
    return nearest
  }
  function choose(x: number, y: number, gesture = false) {
    if (selected) {
      if (gesture || hit(x, y, 0) !== selected) focus(null)
      return
    }
    const p = hit(x, y, gesture ? 42 : 4)
    if (p) focus(p)
    else if (gesture)
      notify(
        photos.length
          ? '请将指示点移到照片附近再捏合。'
          : '先上传照片，即可捏合选取。',
      )
  }
  function clear() {
    epoch++
    focus(null)
    for (const p of [...photos]) remove(p)
    slot = 0
  }
  document.querySelector('#clear')!.addEventListener('click', clear)
  document
    .querySelector('#close-focus')!
    .addEventListener('click', () => focus(null))
  document.querySelector('#delete')!.addEventListener('click', () => {
    if (selected) {
      remove(selected)
      photos.forEach(rebuild)
    }
  })
  return {
    enqueue,
    update,
    choose,
    clear,
    focusActive: () => !!selected,
    exit: () => focus(null),
    detail: (v: number) => {
      detail = v
      photos.forEach(rebuild)
    },
    dispose: () => {
      clear()
      shade.geometry.dispose()
      shade.material.dispose()
    },
  }
}
