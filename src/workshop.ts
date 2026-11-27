import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createSnowballs } from './snowballs'
import { bottom, height } from './winter'
import { needleGradientShader, needleUniforms } from './needlePalette'

// A curved bough carries both the runner's footsteps and the individual needles.
function branchPoint(u: number, lane: number) {
  return new T.Vector3(
    (u - 0.5) * 1.7,
    -0.15 +
      lane * 0.34 +
      0.11 * Math.sin(u * 5.1 + lane * 2.3) +
      (u - 0.5) * (lane ? -0.23 : 0.32) +
      0.035 * Math.sin(7 * u + lane * 3),
    1.4 - lane * 0.19 - 1.9 * (u - 0.52) ** 2,
  )
}

export function createWorkshop(
  stage: HTMLElement,
  root: T.Group,
  renderer: T.WebGLRenderer,
  scene: T.Scene,
) {
  const group = new T.Group()
  root.add(group)
  const snow = createSnowballs(stage, renderer, scene)
  const wood = new T.MeshStandardMaterial({ color: '#41363a', roughness: 0.85 })
  const pine = new T.TextureLoader().load('./materials/pine.png')
  const positions: number[] = [], pigments: number[] = [], uv: number[] = [], indices: number[] = []
  const elfNames = ['GiftElf', 'CupElf', 'MusicElf']
  for (let lane = 0; lane < elfNames.length; lane++) {
    const path = new T.CatmullRomCurve3(Array.from({ length: 28 }, (_, j) => branchPoint(j / 27, lane)))
    group.add(new T.Mesh(new T.TubeGeometry(path, 36, 0.0055, 7, false), wood))
    for (let j = 0; j < 88; j++) {
      const u = (j + 0.35) / 88
      const base = branchPoint(u, lane)
      const a = j * 2.39996, ripple = Math.sin(j * 18.12 + lane)
      const reach = 0.14 + 0.14 * (0.5 + 0.5 * ripple)
      const axis = new T.Vector3(0.12 * Math.cos(4 * u + lane) + 0.07 * Math.sin(a), -0.38 - 0.36 * Math.cos(a), Math.sin(a))
      axis.normalize().multiplyScalar(reach)
      const width = new T.Vector3(1, 0.4 * Math.sin(a + 0.6), 0.13 * ripple).normalize().multiplyScalar(reach * 0.33)
      const start = positions.length / 3
      for (let row = 0; row <= 4; row++) {
        const v = row / 4
        const center = base.clone().addScaledVector(axis, v)
        center.y += 0.045 * Math.sin(v * Math.PI)
        for (const side of [-1, 1]) {
          positions.push(...center.clone().addScaledVector(width, side).toArray())
          pigments.push((base.y - bottom) / height, .96 + .055 * ripple)
          uv.push((side + 1) / 2, v)
        }
        const i = start + 2 * row
        if (row < 4) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('pigment', new T.Float32BufferAttribute(pigments, 2))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const needles = new T.ShaderMaterial({
    uniforms: { pine: { value: pine }, ...needleUniforms }, side: T.DoubleSide,
    vertexShader: `attribute vec2 pigment; varying vec2 st; varying vec3 tint;
      ${needleGradientShader}
      void main(){st=uv;tint=needleTint(pigment.x)*pigment.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D pine;varying vec2 st;varying vec3 tint;
      void main(){vec4 leaf=texture2D(pine,st);if(leaf.a<.40)discard;
      gl_FragColor=vec4(tint*(.14+1.46*dot(leaf.rgb,vec3(.25,.65,.1))),1.);}`,
  })
  group.add(new T.Mesh(geometry, needles))
  const runners: { body: T.Group; figure: T.Mesh; parcel: T.Mesh }[] = []
  const fabrics = new Set<T.Texture>()
  let closed = false
  new GLTFLoader().loadAsync('./ornaments/winter-elves.glb').then(({scene: models}) => {
    models.traverse(node => {
      if (!(node instanceof T.Mesh)) return
      const material = node.material as T.MeshStandardMaterial
      for (const texture of [material.map, material.normalMap, material.metalnessMap, material.roughnessMap])
        if (texture) fabrics.add(texture)
      if (closed) { node.geometry.dispose(); material.dispose() }
    })
    if (closed) { fabrics.forEach(texture => texture.dispose()); return }
    const gift = models.getObjectByName('Parcel') as T.Mesh
    for (const [lane, name] of elfNames.entries()) {
      const body = new T.Group()
      const figure = models.getObjectByName(name) as T.Mesh
      const parcel = gift.clone()
      parcel.scale.setScalar(.32)
      parcel.position.fromArray(figure.userData.parcelAnchor)
      body.scale.setScalar(.28 - .012 * lane)
      body.add(figure, parcel)
      group.add(body)
      runners.push({ body, figure, parcel })
    }
  }).catch(error => console.warn('枝头精灵未能载入', error))
  return {
    throwSnow: snow.launch,
    update(
      dt: number,
      t: number,
      spread: number,
      blocked: boolean,
      gentle: boolean,
    ) {
      snow.update(dt, blocked, gentle)
      group.visible = spread < 0.65 && !blocked
      if (!group.visible) return
      const size = 1 - T.MathUtils.smoothstep(spread, 0.03, 0.65)
      group.scale.setScalar(size)
      runners.forEach(({ body, figure, parcel }, lane) => {
        const theta = t * (gentle ? .21 : .52 + lane * .06) + lane * 2.4 + 0.2
        const u = 0.5 + 0.445 * Math.sin(theta)
        const travel = Math.cos(theta)
        const pace = Math.sin(theta) * 18 + lane
        body.position.copy(branchPoint(u, lane))
        const stride = Math.sin(pace) * Math.min(1,Math.abs(travel)*3)
        body.position.y += .009 * Math.abs(stride)
        const direction = Math.tanh(5 * travel)
        body.rotation.set(.035, direction * 1.21, -.035 * direction + .036 * stride)
        figure.morphTargetInfluences![0] = Math.max(-stride, 0)
        figure.morphTargetInfluences![1] = Math.max(stride, 0)
        parcel.rotation.z = .055 * stride
      })
    },
    dispose() {
      snow.dispose()
      pine.dispose()
      fabrics.forEach(texture => texture.dispose())
      closed = true
    },
  }
}
