import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { cloudTarget, bottom, height, radius } from './winter'
import { selectedOrnaments } from './selectedOrnaments'

export function hangTreeLights(scene: T.Scene, root: T.Group, renderer: T.WebGLRenderer, compact: boolean) {
  const studio = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  const reflection = pmrem.fromScene(studio, 0.035)
  studio.dispose()
  pmrem.dispose()
  scene.environment = reflection.texture
  renderer.transmissionResolutionScale = compact ? 0.4 : 0.65
  const key = new T.DirectionalLight('#fff1d6', 2.3)
  key.position.set(-3, 5, 4)
  const edge = new T.DirectionalLight('#bcc8ff', 2)
  edge.position.set(2, 1, -2)
  scene.add(key, edge, new T.HemisphereLight('#dce6ff', '#7c655d', 0.85))

  const turn = Math.PI * 2
  const count = compact ? 24 : 32
  const homes = Array.from({ length: count }, (_, i) => {
    const h = 0.045 + 0.83 * (i + 0.4) / count
    return {
      kind: i % 3 === 1 ? 1 : 0,
      h, angle: 0.19 + i * 2.39996,
      distance: radius(h) * 1.09 + 0.065,
      scale: (0.19 + 0.044 * (1-h) + 0.025 * Math.sin(i * 72)) * (i === 2 || i === 7 ? 0.94 : 1),
      away: cloudTarget(),
    }
  })
  type Piece = { mesh: T.InstancedMesh; local: T.Matrix4 }
  const sets: { slots: typeof homes; parts: Piece[] }[] = []
  function install(model: T.Object3D, kind: number) {
    const slots = homes.filter(lamp => lamp.kind === kind)
    const parts: Piece[] = []
    model.updateMatrixWorld(true)
    model.traverse(obj => {
      if (!(obj instanceof T.Mesh)) return
      const mesh = new T.InstancedMesh(obj.geometry, obj.material, slots.length)
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      root.add(mesh)
      parts.push({ mesh, local: obj.matrixWorld.clone() })
    })
    sets.push({ slots, parts })
  }
  const ornaments = selectedOrnaments(compact)
  install(ornaments.bauble, 0)
  install(ornaments.ruby, 1)
  const pose = new T.Object3D(), composed = new T.Matrix4()
  return {
    update(time: number, spread: number) {
      for (const { slots, parts } of sets) {
        slots.forEach((lamp, i) => {
          const a = lamp.angle + time * (0.066 + 0.022 * (i % 4))
          pose.position.set(Math.sin(a) * lamp.distance, bottom + height * lamp.h - 0.10, Math.cos(a) * lamp.distance)
          pose.position.y += 0.027 * Math.sin(time * 0.75 + lamp.angle)
          pose.position.lerp(lamp.away, spread)
          pose.scale.setScalar(lamp.scale * (1 - 0.67 * spread))
          pose.rotation.set(0.045 * Math.sin(a), (a + 0.18 * time) % turn, 0.055 * Math.sin(0.83 * time + lamp.angle))
          pose.updateMatrix()
          for (const { mesh, local } of parts)
            mesh.setMatrixAt(i, composed.multiplyMatrices(pose.matrix, local))
        })
        for (const { mesh } of parts) mesh.instanceMatrix.needsUpdate = true
      }
    },
    dispose() {
      ornaments.dispose()
      for (const { parts } of sets) for (const { mesh } of parts) mesh.dispose()
      reflection.dispose()
    },
  }
}
