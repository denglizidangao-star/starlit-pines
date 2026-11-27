import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const metal = (color: string, roughness: number) =>
  new T.MeshStandardMaterial({ color, metalness: 0.9, roughness })
export const gold = metal('#d6b681', 0.23)
export const filament = new T.MeshStandardMaterial({
  color: '#dfb56f',
  emissive: '#ffe5ac',
  emissiveIntensity: 1.5,
  metalness: 0.38,
  roughness: 0.28,
})
export const frost = filament.clone()
frost.color.set('#cadde8')
frost.emissive.set('#d5ecff')
export const wick = filament.clone()
export function mesh(
  geo: T.BufferGeometry,
  mat: T.Material,
  parent: T.Object3D,
  y = 0,
) {
  const m = new T.Mesh(geo, mat)
  m.position.y = y
  parent.add(m)
  return m
}
export function curve(
  parent: T.Object3D,
  points: T.Vector3[],
  width: number,
  mat: T.Material,
) {
  return mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points),
      Math.max(10, points.length * 2),
      width,
      6,
      false,
    ),
    mat,
    parent,
  )
}
export function pendant(ice: boolean) {
  const g = new T.Group()
  const profile = ice
    ? [
        [0.008, -0.79],
        [0.23, -0.43],
        [0.26, 0.34],
        [0.115, 0.53],
        [0.042, 0.56],
      ]
    : [
        [0.006, -0.56],
        [0.13, -0.54],
        [0.25, -0.46],
        [0.34, -0.29],
        [0.36, -0.1],
        [0.325, 0.06],
        [0.242, 0.23],
        [0.146, 0.37],
        [0.076, 0.49],
        [0.052, 0.55],
      ]
  const geo = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    ice ? 6 : 120,
  )
  if (!ice) {
    const p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i)
      const k = 1 + 0.047 * Math.cos(12 * Math.atan2(x, z) + p.getY(i) * 2.3)
      p.setXYZ(i, x * k, p.getY(i), z * k)
    }
    geo.computeVertexNormals()
  }
  const glass = new T.MeshPhysicalMaterial({
    color: ice ? '#d5edfa' : '#e2d6f4',
    metalness: ice ? 0.04 : 0.12,
    roughness: ice ? 0.09 : 0.115,
    transmission: 0.81,
    thickness: ice ? 0.37 : 0.24,
    ior: ice ? 1.45 : 1.6,
    attenuationColor: new T.Color(ice ? '#9dcede' : '#c5ace5'),
    attenuationDistance: 0.69,
    iridescence: ice ? 0 : 0.47,
    iridescenceIOR: 2,
    iridescenceThicknessRange: [385, 405],
    clearcoat: 1,
    flatShading: ice,
    side: T.DoubleSide,
  })
  mesh(geo, glass, g)
  mesh(new T.CylinderGeometry(0.071, 0.093, 0.083, 24), gold, g, 0.565)
  for (let i = 0; i < 3; i++)
    mesh(
      new T.TorusGeometry(0.079, 0.005, 6, 24),
      gold,
      g,
      0.54 + i * 0.02,
    ).rotation.x = Math.PI / 2
  mesh(new T.TorusGeometry(0.056, 0.009, 8, 30), gold, g, 0.65)
  const wire: Array<T.Vector3> = []
  if (ice) {
    wire.push(
      new T.Vector3(0, 0.53, 0),
      new T.Vector3(-0.046, 0.17, 0),
      new T.Vector3(0.04, -0.17, 0),
      new T.Vector3(0, -0.51, 0),
    )
  } else {
    for (let j = 0; j < 48; j++) {
      const u = j / 47
      wire.push(
        new T.Vector3(
          0.106 * Math.sin(u * Math.PI) * Math.cos(u * 14),
          0.51 - 0.86 * u,
          0.106 * Math.sin(u * Math.PI) * Math.sin(u * 14),
        ),
      )
    }
  }
  curve(g, wire, 0.012, ice ? frost : filament)
  return g
}

// The wooden toy has separate boots but ships as a single unrigged mesh.
// Bend the lower vertices about each hip in two opposing stride poses.
function addStride(geo: T.BufferGeometry) {
  const rest = geo.getAttribute('position')
  geo.morphAttributes.position = [-1, 1].map(phase => {
    const pose = rest.clone()
    for (let i = 0; i < rest.count; i++) {
      const x = rest.getX(i), y = rest.getY(i), z = rest.getZ(i)
      if (y >= 0.32 || Math.abs(x) > 0.145) continue
      const angle = phase * Math.sign(x) * 0.48 * (1 - T.MathUtils.smoothstep(y, 0.23, 0.32))
      const dy = y - 0.32
      pose.setXYZ(i, x, 0.32 + dy * Math.cos(angle) - z * Math.sin(angle), dy * Math.sin(angle) + z * Math.cos(angle))
    }
    return pose
  })
}

// Kenney uses a UV colour atlas. Split its painted regions so the brass trim,
// lacquer and glass have independent surface properties under the same light.
export async function toy(name: string) {
  const { scene } = await new GLTFLoader().loadAsync(
    './ornaments/' + name + '.glb',
  )
  const lantern = name === 'lantern-hanging',
    gift = name === 'present-a-cube'
  const enamel = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: gift ? 0.63 : 0.4,
    metalness: 0.07,
  })
  const trim = lantern ? metal('#60534c', 0.31) : metal('#c0a276', 0.32)
  const lens = new T.MeshPhysicalMaterial({
    color: '#c8ac88',
    emissive: '#ffc987',
    emissiveIntensity: 0.14,
    roughness: 0.15,
    transmission: 0.82,
    thickness: 0.09,
    ior: 1.46,
  })
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const source = obj.material as T.MeshStandardMaterial
    const image = source.map!.image as HTMLImageElement
    const cv = document.createElement('canvas')
    cv.width = image.width
    cv.height = image.height
    const c = cv.getContext('2d')!
    c.drawImage(image, 0, 0)
    const data = c.getImageData(0, 0, cv.width, cv.height).data
    const geo = obj.geometry.index
      ? obj.geometry.toNonIndexed()
      : obj.geometry.clone()
    const uv = geo.attributes.uv,
      colors: number[] = []
    geo.clearGroups()
    let last = -1,
      start = 0
    for (let i = 0; i < uv.count; i++) {
      const x = Math.min(
        cv.width - 1,
        Math.max(0, Math.floor(uv.getX(i) * cv.width)),
      )
      const y = Math.min(
        cv.height - 1,
        Math.max(0, Math.floor(uv.getY(i) * cv.height)),
      )
      const offset = (y * cv.width + x) * 4
      const [r, g, b] = data.slice(offset, offset + 3)
      const isGold = r > 245 && g > 145 && b < 112
      const category = lantern
        ? isGold
          ? 2
          : 1
        : isGold || (gift && r > g * 1.8)
          ? 1
          : 0
      const color = new T.Color().setRGB(
        r / 255,
        g / 255,
        b / 255,
        T.SRGBColorSpace,
      )
      if (!lantern && r > g * 1.8 && g < 115)
        color
          .set(gift ? '#695979' : '#435474')
          .multiplyScalar(0.65 + (r - 170) / 130)
      if (gift && b > r * 0.9)
        color.set('#776886').multiplyScalar(0.6 + r / 560)
      colors.push(color.r, color.g, color.b)
      if (i % 3 === 0 && last !== category) {
        if (last !== -1) geo.addGroup(start, i - start, last)
        last = category
        start = i
      }
    }
    geo.addGroup(start, uv.count - start, last)
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    if (name === 'nutcracker') addStride(geo)
    obj.geometry.dispose()
    obj.geometry = geo
    obj.material = [enamel, trim, lens]
    obj.updateMorphTargets()
    source.map?.dispose()
    source.dispose()
  })
  const box = new T.Box3().setFromObject(scene),
    dim = box.getSize(new T.Vector3()),
    mid = box.getCenter(new T.Vector3())
  const s = (gift ? 0.42 : 1.32) / dim.y
  scene.scale.setScalar(s)
  scene.position.copy(mid).multiplyScalar(-s)
  const result = new T.Group()
  result.add(scene)
  if (lantern) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      curve(
        result,
        [
          [0.27, 0.0],
          [0.25, -0.15],
          [0.185, -0.46],
        ].map(([r, y]) => new T.Vector3(r * Math.sin(a), y, r * Math.cos(a))),
        0.011,
        trim,
      )
    }
    mesh(new T.SphereGeometry(0.075, 18, 12), wick, result, -0.05).scale.y =
      1.75
  }
  return { result, lens }
}


export async function snowballModel() {
  const [snowColor, snowNormal] = await Promise.all(
    ['Diffuse', 'nor_gl'].map((key) =>
      new T.TextureLoader().loadAsync('./ornaments/snow-' + key + '.jpg'),
    ),
  )
  snowColor.colorSpace = T.SRGBColorSpace
  const snow = new T.Group()
  const packed = new T.SphereGeometry(0.46, 80, 64),
    samples = packed.attributes.position
  for (let i = 0; i < samples.count; i++) {
    const x = samples.getX(i),
      y = samples.getY(i),
      z = samples.getZ(i)
    const d =
      1 +
      0.016 * Math.sin(41 * x + 17 * y) * Math.cos(37 * z - 13 * y) +
      0.014 * Math.sin(8 * y + 4 * z)
    samples.setXYZ(i, x * d, y * d * 0.96, z * d)
  }
  packed.computeVertexNormals()
  mesh(
    packed,
    new T.MeshStandardMaterial({
      map: snowColor,
      color: '#ccdced',
      roughness: 0.97,
      normalMap: snowNormal,
      normalScale: new T.Vector2(1.25, 1.25),
    }),
    snow,
    -0.08,
  )
  return snow
}
