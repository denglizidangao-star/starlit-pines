import * as T from 'three'

// The silhouettes are small Christmas ornaments at tree scale and fully modelled
// toys in close-up. Local +Z faces the viewer; each right arm has a shoulder pivot.
const looks = [
  {
    cookie: true,
    coat: '#c24148',
    accent: '#faf0c7',
    skin: '#c67c41',
    words: '叮叮当！圣诞快乐！',
  },
  {
    cookie: false,
    coat: '#2b7980',
    accent: '#e7aa45',
    skin: '#b97e5c',
    words: '放学啦！一起看雪吗？',
  },
  {
    cookie: true,
    coat: '#368275',
    accent: '#ffc56b',
    skin: '#aa6135',
    words: '送你一颗肉桂星星！',
  },
  {
    cookie: false,
    coat: '#b24e61',
    accent: '#f4d6ac',
    skin: '#e7ae88',
    words: '嗨！我的围巾飞起来啦！',
  },
  {
    cookie: true,
    coat: '#9865a0',
    accent: '#cee9dc',
    skin: '#d28d4d',
    words: '接住！一份糖霜祝福！',
  },
  {
    cookie: false,
    coat: '#576996',
    accent: '#c4dc84',
    skin: '#975f49',
    words: '猜猜我许了什么愿？',
  },
]

function makeCast() {
  const sphere = new T.SphereGeometry(1, 24, 17)
  const cone = new T.ConeGeometry(1, 1, 32)
  const shapes: T.BufferGeometry[] = [sphere, cone]
  const paints = new Map<string, T.MeshStandardMaterial>()
  function part(
    parent: T.Object3D,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: T.BufferGeometry = sphere,
  ) {
    let paint = paints.get(color)
    if (!paint) {
      paint = new T.MeshStandardMaterial({ color, roughness: 0.58 })
      paints.set(color, paint)
    }
    const piece = new T.Mesh(geo, paint)
    piece.position.set(x, y, z)
    piece.scale.set(w, h, d)
    parent.add(piece)
    return piece
  }
  function piping(
    parent: T.Object3D,
    color: string,
    thickness: number,
    coords: number[][],
  ) {
    const curve = new T.CatmullRomCurve3(
      coords.map(([x, y, z]) => new T.Vector3(x, y, z)),
    )
    const tube = new T.TubeGeometry(
      curve,
      Math.max(6, coords.length * 3),
      thickness,
      6,
      false,
    )
    shapes.push(tube)
    part(parent, color, 0, 0, 0, 1, 1, 1, tube)
  }
  const icing = '#fff1cf',
    ink = '#3e2528',
    hair = ['#513535', '#402b27', '#35282f']
  const actors = looks.map(({ cookie, coat, accent, skin }, index) => {
    const style = Math.floor(index / 2)
    const body = new T.Group(),
      arm = new T.Group(),
      legs = new T.Group()
    body.add(arm, legs)
    const h = cookie ? 0.36 : 0.4
    if (!cookie) {
      // A two-pocket satchel is visible when the child banks on approach.
      part(body, accent, 0, -0.12, -0.13, 0.33, 0.35, 0.145)
      part(body, accent, -0.29, -0.24, -0.05, 0.095, 0.13, 0.093)
    }
    for (const side of [-1, 1]) {
      const x = side * 0.155
      const leg = part(
        legs,
        cookie ? skin : '#354454',
        x,
        -0.51,
        0,
        0.116,
        0.197,
        0.1,
      )
      leg.rotation.z = side * 0.23
      if (cookie)
        piping(legs, icing, 0.016, [
          [x - 0.07, -0.55, 0.08],
          [x - 0.03, -0.56, 0.1],
          [x + 0.018, -0.53, 0.1],
          [x + 0.065, -0.55, 0.082],
        ])
      else
        part(
          legs,
          '#513a32',
          x + side * 0.047,
          -0.66,
          0.045,
          0.13,
          0.086,
          0.132,
        )
    }
    part(
      body,
      cookie ? skin : coat,
      0,
      -0.17,
      0.01,
      0.275,
      0.33,
      cookie ? 0.104 : 0.17,
    )
    if (!cookie) {
      for (const side of [-1, 1])
        piping(body, accent, 0.018, [
          [side * 0.171, 0.062, 0.08],
          [side * 0.2, -0.06, 0.124],
          [side * 0.2, -0.17, 0.13],
        ])
    }
    for (let i = 0; i < 2; i++)
      part(
        body,
        cookie ? [coat, accent][i] : '#f2cb8c',
        0,
        -0.19 - i * 0.115,
        cookie ? 0.115 : 0.171,
        0.032,
        0.032,
        0.018,
      )

    const left = part(
      body,
      cookie ? skin : coat,
      -0.306,
      -0.095,
      0.0,
      0.098,
      0.208,
      0.09,
    )
    left.rotation.z = -0.86
    if (!cookie) part(body, accent, -0.439, -0.197, 0.014, 0.083, 0.088, 0.08)
    arm.position.set(0.19, -0.039, 0)
    const sleeve = part(
      arm,
      cookie ? skin : coat,
      0.112,
      0.096,
      0.01,
      0.099,
      0.205,
      0.093,
    )
    sleeve.rotation.z = -0.75
    part(arm, cookie ? skin : accent, 0.222, 0.234, 0.025, 0.092, 0.103, 0.082)
    part(
      arm,
      cookie ? skin : accent,
      0.158,
      0.262,
      0.043,
      0.039,
      0.065,
      0.047,
    ).rotation.z = 0.25
    if (cookie) {
      piping(arm, icing, 0.016, [
        [0.118, 0.163, 0.085],
        [0.157, 0.155, 0.107],
        [0.167, 0.123, 0.106],
        [0.205, 0.12, 0.088],
      ])
      piping(body, icing, 0.016, [
        [-0.427, -0.109, 0.075],
        [-0.394, -0.11, 0.09],
        [-0.377, -0.143, 0.09],
        [-0.344, -0.14, 0.086],
      ])
    }

    if (!cookie && style === 1)
      for (const side of [-1, 1]) {
        part(body, hair[style], side * 0.26, 0.28, -0.035, 0.13, 0.137, 0.11)
        part(body, accent, side * 0.29, 0.29, 0.047, 0.049, 0.03, 0.039)
      }
    part(body, skin, 0, h, 0.02, 0.31, 0.286, cookie ? 0.133 : 0.218)
    const face = cookie ? 0.15 : 0.226
    if (cookie) {
      const ring = Array.from({ length: 33 }, (_, i) => {
        const a = (i * Math.PI) / 16
        return [0.267 * Math.cos(a), h + 0.24 * Math.sin(a), 0.086]
      })
      piping(body, icing, 0.014, ring)
    } else {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.097
        const lock = part(
          body,
          hair[style],
          x,
          h + 0.17 - 0.051 * Math.abs(i - 2),
          0.14,
          0.095,
          0.099,
          0.077,
        )
        lock.rotation.z = 0.3
      }
      part(body, skin, 0, h - 0.027, face, 0.044, 0.047, 0.041)
    }
    for (const side of [-1, 1]) {
      part(body, ink, side * 0.098, h + 0.006, face - 0.007, 0.03, 0.043, 0.023)
      part(
        body,
        '#fff8df',
        side * 0.098 - 0.007,
        h + 0.019,
        face + 0.013,
        0.009,
        0.011,
        0.006,
      )
      part(
        body,
        cookie ? '#da795f' : '#da907d',
        side * 0.175,
        h - 0.044,
        face - 0.034,
        0.049,
        0.025,
        0.012,
      )
    }
    piping(body, cookie ? icing : ink, 0.012, [
      [-0.067, h - 0.056, face],
      [0, h - 0.088, face + 0.006],
      [0.067, h - 0.056, face],
    ])

    if (cookie && style === 0) {
      for (const s of [-1, 1])
        part(
          body,
          coat,
          s * 0.081,
          0.042,
          0.104,
          0.088,
          0.057,
          0.035,
        ).rotation.z = s * 0.26
      part(body, accent, 0, 0.042, 0.133, 0.037, 0.037, 0.026)
      const hat = part(
        body,
        coat,
        -0.089,
        0.649,
        -0.006,
        0.177,
        0.285,
        0.145,
        cone,
      )
      hat.rotation.z = 0.34
      part(body, icing, -0.061, 0.535, 0.018, 0.183, 0.053, 0.144)
      part(body, icing, -0.143, 0.785, 0.005, 0.052, 0.052, 0.052)
    } else {
      part(body, accent, 0, 0.094, 0.048, 0.205, 0.067, 0.146)
      const tail = part(body, accent, -0.173, 0.003, 0.099, 0.064, 0.158, 0.052)
      tail.rotation.z = -0.55
      if (style === 0 || style === 2) {
        part(body, coat, 0, h + 0.187, -0.006, 0.306, 0.155, 0.19)
        part(body, accent, 0, h + 0.154, 0.028, 0.309, 0.052, 0.195)
        part(body, accent, 0.028, h + 0.35, -0.009, 0.074, 0.071, 0.071)
      } else if (cookie) {
        for (const s of [-1, 1])
          part(body, coat, s * 0.285, h + 0.028, 0, 0.071, 0.101, 0.101)
        piping(body, coat, 0.025, [
          [-0.286, h + 0.02, 0],
          [-0.22, h + 0.23, 0],
          [0, h + 0.305, 0],
          [0.22, h + 0.23, 0],
          [0.286, h + 0.02, 0],
        ])
      }
    }
    body.visible = false
    return { body, arm, legs }
  })
  return {
    actors,
    dispose() {
      shapes.forEach((g) => g.dispose())
      paints.forEach((m) => m.dispose())
    },
  }
}

const ease = T.MathUtils.smootherstep
export function createVisitors(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  stage: HTMLElement,
) {
  const cast = makeCast()
  for (const { body } of cast.actors) scene.add(body)
  const fill = new T.HemisphereLight(0xffefdb, 0xb2bccc, 1.75)
  const key = new T.DirectionalLight(0xffedcf, 2.25)
  key.position.set(-3, 5, 6)
  scene.add(fill, key)
  const bubble = document.createElement('div')
  bubble.className = 'visitor-greeting'
  bubble.hidden = true
  stage.append(bubble)
  const ray = new T.Vector3(),
    forward = new T.Vector3(),
    head = new T.Vector3()
  let clock = -3.6,
    index = 0,
    lastStyle = -1,
    visits = 0,
    side = 1
  let available = [0, 2, 4],
    children = [1, 3, 5]
  function next() {
    const child = visits % 2 === 1
    let pool = child ? children : available
    if (!pool.length) {
      pool = child ? (children = [1, 3, 5]) : (available = [0, 2, 4])
    }
    const candidates = pool.filter((i) => i !== lastStyle)
    index = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0]
    pool.splice(pool.indexOf(index), 1)
    lastStyle = index
    side = visits++ % 2 ? -1 : 1
    bubble.textContent = looks[index].words
  }
  let active = false
  return {
    update(dt: number, blocked: boolean, gentle: boolean) {
      if (blocked) {
        if (active) {
          cast.actors[index].body.visible = false
          bubble.hidden = true
          clock = -3.5
          active = false
        }
        return
      }
      clock += dt
      if (clock < 0) return
      if (!active) {
        next()
        active = true
      }
      const { body, arm, legs } = cast.actors[index]
      if (clock >= 5.8) {
        body.visible = false
        bubble.hidden = true
        active = false
        clock = -6 - Math.random() * 4
        return
      }
      body.visible = true
      const enter = ease(clock, 0, 2.25),
        exit = ease(clock, 3.25, 5.8)
      const near = enter * (1 - exit)
      const x =
        side *
        ((1 - enter) * 0.28 -
          exit * 0.74 +
          0.17 * Math.sin(enter * Math.PI) -
          0.14 * Math.sin(exit * Math.PI))
      const y =
        0.07 +
        ((index % 3) - 1) * 0.24 * (1 - enter) +
        0.38 * exit +
        0.1 * Math.sin(enter * Math.PI)
      const depth =
        T.MathUtils.lerp(8.2, gentle ? 4.3 : 2.05, near) + exit * 1.6
      // Unproject through the actual off-axis camera so the closest point is at
      // the visual centre, even while the viewer zooms or changes orientation.
      camera.getWorldDirection(forward)
      ray.set(x, y, 0).unproject(camera).sub(camera.position)
      body.position
        .copy(camera.position)
        .addScaledVector(ray, depth / ray.dot(forward))
      body.quaternion.copy(camera.quaternion)
      body.rotateY(
        side * (0.85 * (1 - enter) - 1.2 * exit + 0.105 * Math.sin(clock * 3)),
      )
      body.rotateZ(
        side *
          (0.26 * (1 - enter) - 0.4 * exit + 0.038 * Math.sin(clock * 3.1)),
      )
      const pop = ease(clock, 0, 0.48) * (1 - ease(clock, 5.27, 5.8))
      body.scale.setScalar((0.47 * pop) / camera.zoom)
      arm.rotation.z =
        0.11 + 0.37 * Math.sin(clock * (6.2 + index * 0.23) + index)
      legs.rotation.z = 0.09 * Math.sin(clock * 4 + index)
      bubble.hidden = near < 0.8
      if (!bubble.hidden) {
        body.updateMatrixWorld()
        head.set(0, 0.88, 0).applyMatrix4(body.matrixWorld).project(camera)
        bubble.style.left = 50 + 50 * head.x + '%'
        bubble.style.top = 50 - 50 * head.y + '%'
        bubble.style.opacity = String(ease(near, 0.8, 0.99))
      }
    },
    dispose() {
      bubble.remove()
      for (const actor of cast.actors) scene.remove(actor.body)
      scene.remove(fill, key)
      cast.dispose()
    },
  }
}
