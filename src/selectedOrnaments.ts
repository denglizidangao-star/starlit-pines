import * as T from 'three'
import { gold, mesh } from './ornaments'

// Paint the enamel and foil once. All revolving baubles share these two maps.
function paintedBauble() {
  const width = 1024, height = 512
  const canvas = () => {
    const image = document.createElement('canvas')
    image.width = width
    image.height = height
    return image.getContext('2d')!
  }
  const enamel = canvas(), foil = canvas()
  const glaze = enamel.createLinearGradient(0, 0, 80, height)
  glaze.addColorStop(0, '#192759')
  glaze.addColorStop(.46, '#314ca2')
  glaze.addColorStop(.65, '#1d347e')
  glaze.addColorStop(1, '#192958')
  enamel.fillStyle = glaze
  enamel.fillRect(0, 0, width, height)
  foil.fillStyle = '#080808'
  foil.fillRect(0, 0, width, height)
  for (let row = 0; row < 5; row++) {
    const latitude = (row + .85) / 5.7
    const count = Math.round(9 * Math.sin(Math.PI * latitude))
    for (let i = -1; i <= count; i++) {
      const x = width * (i + .45 * (row % 2)) / count, y = height * latitude
      const rx = 27 / Math.sin(latitude * Math.PI), ry = 26
      for (let facet = 0; facet < 10; facet++) {
        const edge = (k: number) => {
          const a = k * Math.PI / 5 - Math.PI / 2 + .17 * row
          const r = k % 2 ? .44 : 1
          return [x + rx * r * Math.cos(a), y + ry * r * Math.sin(a)] as const
        }
        for (const ctx of [enamel, foil]) {
          ctx.fillStyle = ctx === foil ? '#ddd' : ['#ffe4a0','#bf873e','#efd28b','#a97036'][facet % 4]
          ctx.beginPath()
          ctx.moveTo(x,y)
          ctx.lineTo(...edge(facet))
          ctx.lineTo(...edge(facet + 1))
          ctx.closePath()
          ctx.fill()
        }
      }
    }
  }
  const map = new T.CanvasTexture(enamel.canvas), mask = new T.CanvasTexture(foil.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = mask.wrapS = T.RepeatWrapping
  const material = new T.MeshPhysicalMaterial({
    map, metalnessMap: mask, metalness: .85, roughness: .28, clearcoat: .9,
    clearcoatRoughness: .17, bumpMap: mask, bumpScale: .008,
    emissiveMap: mask, emissive: '#e5a746', emissiveIntensity: .16,
  })
  const group = new T.Group()
  mesh(new T.SphereGeometry(.44, 32, 24), material, group)
  mesh(new T.CylinderGeometry(.10, .115, .09, 16), gold, group, .45)
  const loop = mesh(new T.TorusGeometry(.085, .008, 6, 24), gold, group, .59)
  loop.scale.y = 1.45
  return { group, dispose: () => { map.dispose(); mask.dispose() } }
}

function rubyDrop(compact: boolean) {
  const group = new T.Group()
  const outline = [[.001,-.69],[.248,-.21],[.21,.23],[.15,.32]]
  const gem = new T.LatheGeometry(outline.map(([r,y]) => new T.Vector2(r,y)), 7)
  const ruby = new T.MeshPhysicalMaterial({
    color: '#ad3151', roughness: .145, flatShading: true, metalness: .13,
    transmission: compact ? 0 : .32, thickness: .32, attenuationColor: new T.Color('#9b284a'),
    attenuationDistance: .6, ior: 1.55, clearcoat: 1, emissive: '#71122e', emissiveIntensity: .19,
  })
  mesh(gem,ruby,group)
  mesh(new T.CylinderGeometry(.12,.245,.15,7),gold,group,.31)
  for (let i=0; i<2; i++) {
    const ring=mesh(new T.TorusGeometry(.218 - i*.012,.016,6,28),gold,group,.17+i*.087)
    ring.rotation.set(Math.PI/2 + .14,0,-.06)
  }
  const bail=mesh(new T.TorusGeometry(.104,.018,7,24),gold,group,.50)
  bail.scale.y=1.34
  return group
}

export function selectedOrnaments(compact: boolean) {
  const bauble = paintedBauble()
  return { bauble: bauble.group, ruby: rubyDrop(compact), dispose: bauble.dispose }
}
