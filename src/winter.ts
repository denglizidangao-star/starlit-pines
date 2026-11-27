import * as T from 'three'
import { needleGradientShader, needleUniforms } from './needlePalette'

export const tau = Math.PI * 2
let seed = 254198
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const between = (a: number, b: number) => a + (b - a) * random()
export const radius = (h: number) => 1.67 * Math.pow(Math.max(0, 1 - h), 0.83)
export const bottom = -2.13,
  height = 4.56

export function cloudTarget() {
  const u = Math.sqrt(random()),
    r = 0.26 + u * 4.2
  const arm = (Math.floor(random() * 3) * tau) / 3,
    a = arm + u * 3.6 + between(-0.4, 0.4),
    lift = (random() + random() - 1) * (0.3 + 0.65 * u)
  return new T.Vector3(
    Math.cos(a) * r,
    Math.sin(a) * r * 0.39 + lift + Math.cos(a) * r * 0.16,
    Math.sin(a) * r * 0.58 - lift,
  )
}

interface Batch {
  p: number[]
  c: number[]
  s: number[]
  dest: number[]
  k: number[]
}
const batch = (): Batch => ({ p: [], c: [], s: [], dest: [], k: [] })
function dot(
  b: Batch,
  x: number,
  y: number,
  z: number,
  c: number[],
  s: number,
  kind = 0,
) {
  b.p.push(x, y, z)
  b.c.push(...c)
  b.s.push(s)
  b.k.push(kind)
  const d = cloudTarget()
  b.dest.push(d.x, d.y, d.z)
}
const particleVertex = `
 attribute float size; attribute float kind; attribute vec3 target;
 uniform float elapsed, spread, pixelScale, drift, snow, flow;
 #ifdef PINE_PARTICLES
 ${needleGradientShader}
 #endif
 varying vec3 tint; varying float style, strength;
 void main(){
  float seed=fract(sin(float(gl_VertexID)*12.9898)*43758.5453);
  float phaseSpread=smoothstep(.19*clamp((position.y+2.25)/4.9,0.,1.),1.,spread);
  vec3 p=mix(position,target,phaseSpread);
  float gust=sin(3.14159*phaseSpread);
  p.xz+=vec2(target.z,-target.x)*gust*.24;
  p.z+=gust*(.44+.65*seed);
  p.x+=sin(elapsed*.42+p.y*3.+seed*6.)*drift*(.009+.10*spread);
  p.y+=cos(elapsed*.61+seed*19.)*drift*(.011+.11*spread);
  if(snow>.5){p.y=mod(p.y-elapsed*(.026+.035*seed)+6.,12.)-6.;p.x+=.13*sin(elapsed*.15+p.y);}
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(size*pixelScale/-mv.z,0.85,95.);
  vec3 nebula=mix(vec3(.48,.68,.84),vec3(.77,.55,.74),.5+.5*sin(target.x+target.z));
  vec3 pigment=color;
  #ifdef PINE_PARTICLES
    pigment=(needleTint(color.x)+color.z*vec3(1.,.75,1.))*color.y;
  #endif
  tint=mix(pigment,mix(nebula,vec3(.97,.76,.45),step(.92,seed))*(.42+.54*seed),spread*.86);
  style=kind;strength=.83+.17*sin(elapsed*(.55+seed)+seed*39.);
  if(flow>0.){
    float phase=position.y*4.6-elapsed*flow;
    float crest=pow(.5+.5*cos(phase),18.);
    float wake=.5+.5*cos(phase+.65);
    tint=mix(tint,vec3(1.,.91,.72),crest*.72);
    strength*=.43+.37*wake+crest*1.12;
    gl_PointSize*=1.+.65*crest;
  }
 }`
const particleFragment = `
 varying vec3 tint; varying float style,strength;uniform float opacity;
 void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;
 if(r>=1.)discard;
 float a=(1.-smoothstep(.50,1.,r))*.87;
 if(style>.5){a=exp(-r*r*7.)*.83+(1.-smoothstep(.06,.23,r))*.7;}
 if(style>1.5){vec2 t=abs(q)*2.;float ray=exp(-min(t.x,t.y)*34.)*pow(max(0.,1.-max(t.x,t.y)),2.);a=exp(-r*r*17.)+ray*.9;}
 gl_FragColor=vec4(tint*strength,a*opacity);}
 `
function points(b: Batch, add = true, drift = 1, snow = 0) {
  const geo = new T.BufferGeometry()
  for (const [key, data, n] of [
    ['position', b.p, 3],
    ['color', b.c, 3],
    ['size', b.s, 1],
    ['target', b.dest, 3],
    ['kind', b.k, 1],
  ] as const)
    geo.setAttribute(key, new T.Float32BufferAttribute(data, n))
  const mat = new T.ShaderMaterial({
    vertexShader: particleVertex,
    fragmentShader: particleFragment,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
    uniforms: {
      elapsed: { value: 0 },
      spread: { value: 0 },
      pixelScale: { value: 600 },
      drift: { value: drift },
      snow: { value: snow },
      flow: { value: 0 },
      opacity: { value: 1 },
    },
  })
  const obj = new T.Points(geo, mat)
  obj.frustumCulled = false
  return obj
}

function foliage(compact: boolean) {
  const b = batch()
  // Individual sprays follow a curved bough. Each pair of side shoots has its own taper.
  for (let tier = 0; tier < 17; tier++) {
    const h = tier / 17,
      branches = Math.round(7 + 9 * (1 - h)),
      twist = tier * 2.39996
    for (let j = 0; j < branches; j++) {
      const angle = twist + ((j + between(-0.12, 0.12)) * tau) / branches
      const len = radius(h) * between(0.88, 1.06),
        twistTip = between(-0.16, 0.16),
        base = bottom + height * h + between(-0.045, 0.045)
      const rows = Math.ceil(7 + 6 * (1 - h))
      for (let row = 0; row < rows; row++) {
        const u = (row + 0.4) / rows
        for (const side of [-1, 1]) {
          const reach = len * (0.17 * (1 - u) + 0.065) * between(0.8, 1.2)
          const samples = Math.floor((compact ? 5 : 7) + 3 * (1 - h))
          const light = between(0.76, 1.36) * (row % 3 === 0 ? 1.18 : 1)
          for (let n = 0; n < samples; n++) {
            const v = random(),
              ang = angle + u * twistTip,
              along = len * (u + 0.135 * v),
              lateral = side * reach * v
            const x = along * Math.sin(ang) + lateral * Math.cos(ang)
            const z = along * Math.cos(ang) - lateral * Math.sin(ang)
            const y =
              base +
              0.16 * (1 - h) -
              (0.29 + 0.17 * (1 - h)) * Math.sin(u * 1.6) +
              0.13 * u * u * u +
              0.09 * v +
              between(-0.042, 0.042)
            const l = light * (0.45 + 0.55 * u) * between(0.66, 1.15)
            const frost = random() > 0.946
            const ice = frost ? 0.32 : 0
            const c = [tier / 16, l, ice]
            dot(b, x, y, z, c, between(0.012, 0.028) * (frost ? 1.25 : 1))
          }
        }
      }
    }
  }
  const obj = points(b, false)
  obj.material.defines = { PINE_PARTICLES: 1 }
  Object.assign(obj.material.uniforms, needleUniforms)
  obj.material.depthWrite = true
  obj.renderOrder = -1
  return obj
}

function garlands() {
  const b = batch()
  for (let j = 0; j < 3500; j++) {
    const h = between(0.025, 0.99),
      a = h * tau * 4.35 + 0.5
    const strand = j % 3,
      offset = (strand - 1) * 0.034
    const r = radius(h) * 1.1 + 0.055 + between(-0.024, 0.024)
    const y =
      bottom +
      height * h +
      offset +
      0.02 * Math.sin(a * 3 + strand) +
      between(-0.018, 0.018)
    const light = between(0.6, 1)
    dot(
      b,
      Math.sin(a) * r,
      y,
      Math.cos(a) * r,
      [light, 0.72 * light, 0.34 * light],
      between(0.009, 0.024),
    )
  }
  for (let j = 0; j < 270; j++) {
    const h = (j + 0.5) / 272,
      a = h * tau * 4.35 + 0.5,
      r = radius(h) * 1.1 + 0.061
    const c = j % 7 === 0 ? [1, 0.39, 0.12] : [1, 0.795, 0.45]
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = bottom + height * h
    dot(b, x, y, z, c, 0.043)
    dot(b, x, y, z, c, j % 13 === 0 ? 0.23 : 0.115, j % 13 === 0 ? 2 : 1)
  }
  for (let j = 0; j < 215; j++) {
    const h = random() * 0.96,
      a = random() * tau,
      r = radius(h) * between(0.7, 1.09)
    const c =
      j % 5 === 0
        ? [0.97, 0.27, 0.18]
        : j % 4 === 0
          ? [0.58, 0.89, 0.81]
          : [1, 0.78, 0.44]
    dot(
      b,
      r * Math.sin(a),
      bottom + height * h,
      r * Math.cos(a),
      c,
      between(0.035, 0.14),
      j % 9 === 0 ? 2 : 1,
    )
  }
  return points(b)
}

function silkRibbon(cool: boolean) {
  const b = batch()
  const from = new T.Color(cool ? 0x69cfaf : 0xe85c72)
  const to = new T.Color(cool ? 0x9bcbea : 0xffbd79)
  const tint = new T.Color()
  for (let i = 0; i < 1550; i++) {
    const u = i / 1549
    const h = 0.05 + u * 0.89
    const angle = h * tau * 3.15 + (cool ? 1.6 : 4.35)
    const r = radius(h) * 1.1 + 0.11
    const wave = Math.sin(angle * 1.5 + (cool ? 0 : 2))
    const y = bottom + h * height + wave * 0.048
    const x = Math.sin(angle) * r,
      z = Math.cos(angle) * r
    tint
      .copy(from)
      .lerp(to, 0.5 + 0.5 * Math.sin(angle * 0.82))
      .convertLinearToSRGB()
    const rgb = tint.toArray()
    dot(b, x, y, z, rgb, 0.014)
    if (i % 2 === 0) dot(b, x, y + 0.021 + 0.014 * wave, z, rgb, 0.011)
    if (i % 19 === 0) dot(b, x, y, z, rgb, 0.084, 1)
    if (i % 127 === 0) dot(b, x, y, z, rgb, 0.14, 2)
  }
  const ribbon = points(b, true, 0.15)
  ribbon.material.uniforms.flow.value = cool ? 1.32 : 1.83
  ribbon.renderOrder = 1
  return ribbon
}

// The stamped star has a rolled perimeter and five raised leaves on each face.
function pressedGoldStar() {
  const corners = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + i * Math.PI / 5
    const r = i % 2 ? .158 : .32
    return new T.Vector2(r * Math.cos(a), r * Math.sin(a))
  })
  const outline = new T.CurvePath<T.Vector2>()
  for (let i = 0; i < corners.length; i++) {
    const p = corners[i], next = corners[(i + 1) % 10]
    const before = p.clone().lerp(corners[(i + 9) % 10], .08)
    const after = p.clone().lerp(next, .08)
    outline.add(new T.QuadraticBezierCurve(before, p, after))
    outline.add(new T.LineCurve(after, next.clone().lerp(p, .08)))
  }
  const rim = outline.getSpacedPoints(150).slice(0, -1)
  const coords: number[] = [], indices: number[] = []
  const rings = 30, n = rim.length
  coords.push(0, 0, -.066)
  for (let j = 1; j < rings; j++) {
    const latitude = (j / rings - .5) * Math.PI
    const u = Math.cos(latitude), face = Math.sin(latitude)
    for (const p of rim) {
      const a = Math.atan2(p.y, p.x) - Math.PI / 2
      const petal = (.5 + .5 * Math.cos(5 * a)) ** 2
      const ridge = .165 * petal * Math.sin(Math.PI * u) ** 1.35
      coords.push(p.x * u, p.y * u, face * (.066 + ridge))
    }
  }
  const top = coords.length / 3
  coords.push(0, 0, .066)
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n
    indices.push(0, 1 + next, 1 + i)
    for (let j = 0; j < rings - 2; j++) {
      const row = 1 + j * n, a = row + i, b = row + next
      indices.push(a, b, a + n, b, b + n, a + n)
    }
    const last = top - n
    indices.push(last + i, last + next, top)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return new T.Mesh(geo, new T.MeshStandardMaterial({
    color: '#e6b35b', metalness: .88, roughness: .28,
    emissive: '#a26023', emissiveIntensity: .11,
  }))
}

function star() {
  const group = new T.Group()
  group.add(pressedGoldStar())
  const glow = batch()
  dot(glow, 0, 0, -0.02, [1, 0.7, 0.32], 1.07, 1)
  group.add(points(glow))
  return group
}

function instancedPlane(rows: number) {
  const plane = new T.PlaneGeometry(1, 1, 1, rows)
  const geo = new T.InstancedBufferGeometry()
  geo.setIndex(plane.index)
  geo.setAttribute('position', plane.getAttribute('position'))
  geo.setAttribute('uv', plane.getAttribute('uv'))
  return geo
}
// Each textured spray curves away from a branch joint. Its narrow sides roll
// towards the viewer at different angles as the tree rotates.
function texturedSprays(compact: boolean, texture: T.Texture) {
  const geometry = instancedPlane(5)
  const anchors: number[] = [],
    axes: number[] = [],
    sides: number[] = []
  const pigments: number[] = [],
    turns: number[] = [],
    targets: number[] = []
  const tiers = compact ? 11 : 13
  for (let tier = 0; tier < tiers; tier++) {
    const h = (tier + 0.1) / tiers,
      count = Math.round(7 + 7 * (1 - h))
    for (let branch = 0; branch < count; branch++) {
      const a = tier * 2.4 + ((branch + between(-0.18, 0.18)) * tau) / count
      const reach = radius(h) * between(0.89, 1.1)
      const lift = between(-0.06, 0.09),
        bend = between(-0.28, 0.28)
      for (let row = 0; row < 4; row++) {
        const u = 0.16 + row * 0.2,
          yaw = a + bend * u
        for (const side of [-1, 1]) {
          const len = (0.2 + reach * 0.41) * (1 - 0.2 * u) * between(0.85, 1.12)
          const heading = yaw + side * (0.66 - 0.36 * u + between(-0.14, 0.14))
          const tilt = side * between(0.27, 0.68)
          const width = len * between(0.64, 0.87)
          anchors.push(
            Math.sin(yaw) * u * reach,
            bottom +
              height * h +
              lift -
              0.23 * u +
              0.075 * Math.sin(u * Math.PI),
            Math.cos(yaw) * u * reach,
          )
          axes.push(
            Math.sin(heading) * len,
            len * (0.13 - 0.42 * u + between(-0.18, 0.22)) + 0.26 * h * h,
            Math.cos(heading) * len,
          )
          sides.push(
            Math.cos(heading) * width * Math.cos(tilt),
            Math.sin(tilt) * width,
            -Math.sin(heading) * width * Math.cos(tilt),
          )
          const light = between(0.84, 1.02)
          pigments.push(tier / (tiers - 1), light)
          turns.push(between(0, tau))
          targets.push(...cloudTarget().toArray())
        }
      }
    }
  }
  for (const [key, data, size] of [
    ['anchor', anchors, 3],
    ['axis', axes, 3],
    ['across', sides, 3],
    ['pigment', pigments, 2],
    ['phase', turns, 1],
    ['away', targets, 3],
  ] as const)
    geometry.setAttribute(
      key,
      new T.InstancedBufferAttribute(new Float32Array(data), size),
    )
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    alphaToCoverage: true,
    uniforms: {
      map: { value: texture },
      ...needleUniforms,
      time: { value: 0 },
      spread: { value: 0 },
    },
    vertexShader: `attribute vec3 anchor,axis,across,away;attribute vec2 pigment;attribute float phase;
    ${needleGradientShader}
    uniform float time,spread;varying vec2 st;varying vec3 tint;varying float shimmer;
    void main(){st=uv;float u=uv.y;float size=1.-smoothstep(0.02,.76,spread);
      vec3 d=axis*u+across*position.x;
      d.y+=length(axis)*(.19*sin(u*3.14159)+.17*u*u*u)+.037*u*u*sin(time*1.1+phase);
      d.x+=.021*u*u*cos(time*.7+phase);
      vec3 p=mix(anchor,away,spread)+d*size;vec4 mv=modelViewMatrix*vec4(p,1.);
      vec3 facing=normalize(mat3(modelViewMatrix)*(axis+vec3(0.,.01,0.)));
      tint=needleTint(pigment.x)*pigment.y*(.71+.29*max(0.,dot(facing,normalize(vec3(-.5,.6,.6)))));
      shimmer=pow(.5+.5*cos(length(anchor.xz)*3.+anchor.y*2.+u*2.7-time*1.3),8.);
      gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D map;varying vec2 st;varying vec3 tint;varying float shimmer;
    void main(){vec4 s=texture2D(map,st,-.65);if(s.a<.1)discard;
    float l=dot(s.rgb,vec3(.27,.63,.10));
    vec3 col=tint*(.09+2.05*l)*(.69+.31*st.y);
    gl_FragColor=vec4(col+vec3(.13,.20,.12)*shimmer*l,smoothstep(.1,.81,s.a));}`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

function ribbonDrops(streak: T.Texture, flare: T.Texture) {
  const root = new T.Group()
  const time = { value: 0 },
    spread = { value: 0 }
  for (const starburst of [false, true]) {
    const geo = instancedPlane(1)
    const centers: number[] = [],
      sizes: number[] = [],
      phases: number[] = []
    const count = starburst ? 38 : 660
    for (let i = 0; i < count; i++) {
      const h = 0.035 + ((i + random()) / count) * 0.935,
        a = h * tau * 4.35 + 0.5
      const r = radius(h) * 1.13 + 0.085
      const length = starburst
        ? between(0.07, 0.2)
        : between(0.11, 0.73) *
          (1 - 0.54 * h) *
          (0.82 + 0.18 * Math.sin(21 * h))
      centers.push(
        Math.sin(a) * r,
        bottom + height * h - (starburst ? 0 : length * 0.5),
        Math.cos(a) * r,
      )
      sizes.push(starburst ? length : between(0.014, 0.031), length)
      phases.push(random() * tau)
    }
    geo.setAttribute(
      'centerPos',
      new T.InstancedBufferAttribute(new Float32Array(centers), 3),
    )
    geo.setAttribute(
      'extent',
      new T.InstancedBufferAttribute(new Float32Array(sizes), 2),
    )
    geo.setAttribute(
      'phase',
      new T.InstancedBufferAttribute(new Float32Array(phases), 1),
    )
    const mat = new T.ShaderMaterial({
      uniforms: { map: { value: starburst ? flare : streak }, filament: { value: starburst ? 0 : 1 }, time, spread },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 centerPos;attribute vec2 extent;attribute float phase;
      varying vec2 st;varying float pulse;uniform float time;
      void main(){vec4 mv=modelViewMatrix*vec4(centerPos,1.);st=uv;mv.xy+=position.xy*extent;
      pulse=.45+.55*pow(.5+.5*cos(phase+time*1.4),3.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform sampler2D map;uniform float spread,filament,time;varying vec2 st;varying float pulse;
      void main(){vec4 s=texture2D(map,st);
      float thread=exp(-12.*abs(st.x-.5))*sqrt(st.y)*(.45+.4*pow(.5+.5*cos(st.y*7.+time*2.+pulse*6.),6.));
      gl_FragColor=vec4(1.,.72,.39,(s.r*s.a+filament*thread)*pulse*(1.-smoothstep(.0,.62,spread)));}`,
    })
    const mesh = new T.Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    root.add(mesh)
  }
  return { root, time, spread }
}

export function winter(scene: T.Scene, root: T.Group, compact: boolean) {
  const pine = foliage(compact),
    wire = garlands()
  wire.renderOrder = 1
  wire.material.uniforms.flow.value = 1.05
  wire.material.uniforms.opacity.value = .58
  const ribbons = [silkRibbon(true), silkRibbon(false)]
  ribbons.forEach(ribbon=>ribbon.material.uniforms.opacity.value=.67)
  const loader = new T.TextureLoader()
  const textures = ['pine.png', 'light-streak.webp', 'flare.webp'].map((name) =>
    loader.load('./materials/' + name),
  )
  const sprays = texturedSprays(compact, textures[0]),
    drops = ribbonDrops(textures[1], textures[2])
  root.add(sprays, drops.root)
  root.add(pine, wire, ...ribbons)
  const topper = star(),
    starHome = new T.Vector3(0, bottom + height + 0.24, 0),
    starAway = new T.Vector3()
  root.add(topper)
  const dust = batch(),
    sky = batch(),
    snow = batch()
  for (let i = 0; i < 3200; i++) {
    const a = random() * tau,
      r = Math.pow(random(), 0.7) * 2.8
    const l = between(0.25, 0.78) * (1 - r / 4)
    dot(
      dust,
      r * Math.cos(a),
      bottom - 0.28 + between(-0.027, 0.027),
      r * Math.sin(a),
      [l * 0.69, l * 0.78, l * 0.74],
      between(0.006, 0.026),
    )
  }
  const floor = points(dust, true, 0)
  scene.add(floor)
  const rings = new T.Group()
  rings.position.y = bottom - 0.27
  scene.add(rings)
  for (const [r, opacity] of [
    [1.88, 0.24],
    [2.06, 0.14],
    [2.38, 0.14],
  ]) {
    const p = Array.from(
      { length: 181 },
      (_, i) =>
        new T.Vector3(
          r * Math.cos((i * tau) / 180),
          0,
          r * Math.sin((i * tau) / 180),
        ),
    )
    rings.add(
      new T.Line(
        new T.BufferGeometry().setFromPoints(p),
        new T.LineBasicMaterial({
          color: 0xb79d69,
          transparent: true,
          opacity,
        }),
      ),
    )
  }
  for (let i = 0; i < 1000; i++) {
    const l = between(0.18, 0.69),
      a = random()
    dot(
      sky,
      between(-14, 14),
      between(-8, 8),
      between(-13, -4),
      a > 0.65 ? [l, l * 0.83, l * 0.6] : [l * 0.69, l * 0.84, l],
      between(0.009, 0.038),
      i % 57 === 0 ? 2 : 0,
    )
  }
  for (let i = 0; i < 150; i++) {
    const l = between(0.3, 0.8)
    dot(
      snow,
      between(-7, 7),
      between(-6, 6),
      between(-4, 4),
      [l * 0.84, l * 0.9, l],
      between(0.009, 0.025),
      0,
    )
  }
  const stars = points(sky, true, 0),
    flakes = points(snow, true, 0, 1)
  scene.add(stars, flakes)
  const batches = [
    pine,
    wire,
    topper.children[1] as typeof pine,
    floor,
    stars,
    flakes,
  ]
  return {
    dispose() {
      textures.forEach((texture) => texture.dispose())
    },
    update(t: number, spread: number, pixels: number) {
      sprays.material.uniforms.time.value = drops.time.value = t
      sprays.material.uniforms.spread.value = drops.spread.value = spread
      sprays.visible = spread < 0.76
      drops.root.visible = spread < 0.62
      const dissolve = 1 - T.MathUtils.smoothstep(spread, .40, .98)
      pine.visible = spread > .001 && dissolve > .001
      pine.material.uniforms.opacity.value = T.MathUtils.smoothstep(spread, 0, .4) * dissolve
      wire.material.uniforms.opacity.value = .58 * (1 - .90 * spread)
      for (const obj of batches) {
        obj.material.uniforms.elapsed.value = t
        obj.material.uniforms.pixelScale.value = pixels
      }
      pine.material.uniforms.spread.value =
        wire.material.uniforms.spread.value = spread
      for (const ribbon of ribbons) {
        ribbon.material.uniforms.opacity.value = .67 * (1 - .94 * spread)
        ribbon.material.uniforms.elapsed.value = t
        ribbon.material.uniforms.pixelScale.value = pixels
        ribbon.material.uniforms.spread.value = spread
      }
      const settle = T.MathUtils.smoothstep(spread, .20, .95)
      topper.position.lerpVectors(starHome, starAway, settle)
      topper.rotation.y = -root.rotation.y + 0.2 * Math.sin(t * 0.43)
      topper.scale.setScalar(1 - settle * .80)
      floor.material.uniforms.opacity.value = 1 - spread
      rings.visible = spread < 0.75
    },
  }
}
