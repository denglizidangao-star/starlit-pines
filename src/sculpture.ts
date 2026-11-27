import * as T from 'three'

export const bottom = -2.13,
  height = 4.56,
  tau = Math.PI * 2
export const radius = (h: number) => 1.67 * Math.pow(Math.max(0, 1 - h), 0.83)
let seed = 84439
export function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
export const range = (a: number, b: number) => a + (b - a) * rand()
export function cloudTarget() {
  const u = Math.sqrt(rand()),
    r = 0.18 + 4.25 * u,
    a = (Math.floor(rand() * 3) * tau) / 3 + u * 4.1 + range(-0.38, 0.38)
  const lift = (rand() + rand() - 1) * (0.22 + 0.75 * u)
  return new T.Vector3(
    r * Math.cos(a),
    r * (0.36 * Math.sin(a) + 0.16 * Math.cos(a)) + lift,
    r * 0.7 * Math.sin(a) - lift,
  )
}
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
function axis(h: number) {
  return V(
    0.13 * Math.sin(5.7 * h) * Math.sin(h * Math.PI),
    bottom + height * h,
    0.11 * Math.sin(7 * h + 0.7) * Math.sin(h * Math.PI),
  )
}

// A studio panorama with broad pearl reflectors, narrow strip lights and dark
// flags. Three prefilters it at different roughness levels for the metal surfaces.
export function lightStudio(scene: T.Scene) {
  const w = 256,
    h = 128,
    data = new Uint16Array(w * h * 4)
  const panels = [
    [-1.06, 0.53, 0.35, 0.52, 4.0, 4.35, 4.95],
    [0.68, 0.62, 0.13, 0.53, 4.6, 3.7, 2.65],
    [2.75, 0.18, 0.27, 0.68, 1.35, 2.34, 3.9],
    [-2.22, -0.1, 0.1, 0.49, 2.9, 1.55, 2.22],
    [0.15, -0.62, 0.69, 0.075, 1.65, 1.2, 0.9],
    [2.03, 0.86, 0.7, 0.15, 3.25, 3.55, 4.1],
  ]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) / w - 0.5) * tau,
        v = ((y + 0.5) / h - 0.5) * Math.PI
      const rgb = [0.043, 0.06, 0.102]
      for (const [a, b, sw, sh, r, g, blue] of panels) {
        const dx = Math.atan2(Math.sin(u - a), Math.cos(u - a)) / sw,
          dy = (v - b) / sh
        const k = Math.exp(-1.4 * (dx ** 4 + dy ** 4))
        rgb[0] += r * k
        rgb[1] += g * k
        rgb[2] += blue * k
      }
      for (let j = 0; j < 4; j++)
        data[(y * w + x) * 4 + j] = T.DataUtils.toHalfFloat(
          j === 3 ? 1 : rgb[j],
        )
    }
  const env = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType)
  env.mapping = T.EquirectangularReflectionMapping
  env.needsUpdate = true
  scene.environment = env
  const key = new T.DirectionalLight(0xffecd8, 1.5)
  key.position.set(-3, 5, 4)
  const rim = new T.DirectionalLight(0x92bdff, 1.0)
  rim.position.set(3, 2, -3)
  scene.add(key, rim, new T.HemisphereLight(0xdae2ff, 0x402e52, 0.38))
  return env
}

// Wind and the transition arc share the same local coordinates across metal and dust.
export const motionGLSL = `
  mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  vec3 wind(vec3 p,float t){
    float tip=clamp((p.y+2.42)/5.,0.,1.);
    float sway=.048*tip*sin(t*.72+p.y*.94);
    p.xz=turn(.065*sin(t*.64+p.y*1.32))*p.xz;
    p.y+=length(p.xz)*(.044*sin(t*1.04+p.x*2.3+p.z*1.2));
    p.x+=sway;p.z+=.043*tip*cos(t*.65+p.y*.8);return p;
  }
  float releaseLayer(vec3 p,float k){
    float delay=clamp(.36*(1.-(p.y+2.25)/4.9)+.045*sin(p.x*1.8+p.z),0.,.42);
    return smoothstep(delay,delay+.58,k);
  }
  vec3 flight(vec3 start,vec3 end,float k,float t){
    vec3 p=mix(start,end,k);
    float arc=sin(k*3.141593);
    p.xz=turn(arc*(.82+.12*start.y)+k*.08*sin(t*.24+end.y))*p.xz;
    p.x+=arc*(.82+.21*start.y);p.z+=arc*.33*sin(start.y*2.+t*.3);p.y+=arc*(.35+.14*length(start.xz))+k*.12*sin(t*.59+end.x*1.45);return p;
  }`
export interface Spark {
  p: T.Vector3
  color: T.Color
  size: number
  type: number
}

type Curve = (t: number) => T.Vector3
interface StrokeStyle {
  width: number
  tint: T.Color
  kind: number
  distance: number
  length: number
  strength?: number
}
const pigment = (hex: string) => new T.Color(hex).convertLinearToSRGB()

// Sample each curved brush stroke once. The GPU expands it in view space so
// the finest needles keep their direction when seen edge-on.
class Brushwork {
  position: number[] = []
  tangent: number[] = []
  anchor: number[] = []
  destination: number[] = []
  color: number[] = []
  brush: number[] = []
  path: number[] = []
  index: number[] = []
  add(curve: Curve, steps: number, style: StrokeStyle) {
    const first = this.position.length / 3,
      anchor = curve(0.5),
      end = cloudTarget(),
      seed = rand()
    const points = Array.from({ length: steps + 1 }, (_, i) => curve(i / steps))
    for (let i = 0; i <= steps; i++) {
      const p = points[i],
        u = i / steps
      const tangent = points[Math.min(steps, i + 1)]
        .clone()
        .sub(points[Math.max(0, i - 1)])
        .normalize()
      for (const side of [-1, 1]) {
        this.position.push(p.x, p.y, p.z)
        this.tangent.push(...tangent.toArray())
        this.anchor.push(...anchor.toArray())
        this.destination.push(...end.toArray())
        this.color.push(style.tint.r, style.tint.g, style.tint.b)
        this.brush.push(side, u, style.width, style.kind)
        this.path.push(
          style.distance + u * style.length,
          seed,
          style.strength ?? 1,
        )
      }
      if (i < steps) {
        const a = first + 2 * i
        this.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
  }
  mesh(clock: T.IUniform<number>, scatter: T.IUniform<number>, gold: boolean) {
    const g = new T.BufferGeometry()
    for (const [key, data, n] of [
      ['position', this.position, 3],
      ['tangentDir', this.tangent, 3],
      ['anchor', this.anchor, 3],
      ['destination', this.destination, 3],
      ['color', this.color, 3],
      ['brush', this.brush, 4],
      ['track', this.path, 3],
    ] as const)
      g.setAttribute(key, new T.Float32BufferAttribute(data, n))
    g.setIndex(this.index)
    const m = new T.ShaderMaterial({
      uniforms: { clock, scatter },
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      depthWrite: !gold,
      blending: gold ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `
        attribute vec3 tangentDir,anchor,destination,track;attribute vec4 brush;
        uniform float clock,scatter;varying vec3 tint;varying vec4 ink;varying vec3 path;varying float frontness;
        ${motionGLSL}
        void main(){
          float s=releaseLayer(anchor,scatter);
          vec3 origin=wind(position,clock);
          float gust=sin(s*3.14159);
          vec3 p=flight(wind(anchor,clock),destination,s,clock);
          p+=(origin-wind(anchor,clock))*(1.-s*.94);
          p.x+=gust*brush.y*.32;p.y+=gust*.15*sin(brush.y*4.+track.y*5.);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          vec3 tv=mat3(modelViewMatrix)*tangentDir;
          vec2 side=vec2(-tv.y,tv.x)/(length(tv.xy)+.00001);
          float taper=brush.w<1.5?(.05+.95*pow(max(0.,sin(brush.y*3.141593)),.57)):1.;
          if(brush.w>2.5)taper=.96-.83*brush.y;
          mv.xy+=side*brush.x*brush.z*taper*(1.-s*.72);
          gl_Position=projectionMatrix*mv;
          frontness=.5+.5*clamp((modelViewMatrix*vec4(normalize(vec3(anchor.x,.25,anchor.z)),0.)).z,-1.,1.);
          tint=color;ink=brush;path=track;
        }`,
      fragmentShader: `
        varying vec3 tint;varying vec4 ink;varying vec3 path;varying float frontness;uniform float clock;
        void main(){
          float x=abs(ink.x),u=ink.y,kind=ink.w;
          float edge=1.-smoothstep(.54,1.,x);
          float delta=abs(fract((clock*.82-path.x)/5.7+.5)-.5)*5.7;
          float wave=exp(-delta*delta*9.);
          float grain=.94+.06*sin(u*96.+path.y*56.);
          vec3 col=tint;float a=edge;
          if(kind<1.5){
          float groove=.67+.33*pow(1.-x,2.);
            float curl=.5+.5*cos(u*5.4+path.y*2.7+.24*sin(clock*.62));
            col*=groove*grain*(.53+.59*frontness+.33*curl);
            col+=vec3(.38,.46,.85)*wave*(.38+.62*frontness)*(.30+.70*groove);
            if(kind<.5) col+=vec3(1.,.77,.46)*wave*.70;
            a*=.85+.15*frontness;
          }else if(kind<2.5){
            float glint=pow(.5+.5*cos(path.x*2.2-clock*1.28),8.);
            col*=.85+.51*glint;
            a*=path.z*(.38+.62*pow(1.-x,2.));
          }else{
            float drop=fract(clock*.32+path.y-u*.92);
            float shine=exp(-pow((drop-.49)*13.,2.));
            col=mix(tint,vec3(1.,.89,.64),shine);
            a*=path.z*(1.-smoothstep(.45,1.,u))*(.64+.36*shine);
          }
          if(a<.025)discard;gl_FragColor=vec4(col,a);
        }`,
    })
    const mesh = new T.Mesh(g, m)
    mesh.frustumCulled = false
    mesh.renderOrder = gold ? 2 : 0
    return mesh
  }
}

export function garlandPoint(u: number) {
  const h = 0.058 + 0.95 * u,
    a = 2.72 * tau * u - 1.35 + 0.18 * Math.sin(u * 9)
  const r =
    radius(h) * 1.22 +
    0.075 +
    0.075 * Math.sin(a * 1.45) * Math.sin(u * Math.PI)
  return axis(h).add(
    V(Math.sin(a) * r, 0.105 * Math.sin(a + 0.4), Math.cos(a) * r),
  )
}
export function makeCanopy(
  compact: boolean,
  time: T.IUniform<number>,
  spread: T.IUniform<number>,
) {
  const body = new Brushwork(),
    gold = new Brushwork(),
    foliage: Spark[] = [],
    thread: Spark[] = []
  const blue = [
    '#182654',
    '#29376d',
    '#4b428b',
    '#405bb2',
    '#586dd1',
    '#787bd6',
    '#aa90dd',
    '#83abf2',
    '#d3d7ff',
  ].map(pigment)
  const bark = pigment('#675a74'),
    silver = pigment('#adaccd'),
    honey = pigment('#ffc574'),
    goldDust = pigment('#ffe7b7')
  const glitter = [pigment('#9eb8ff'), pigment('#aba4f5'), goldDust, silver]
  const tiers = 8
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6
    body.add(
      (u) => {
        const p = axis(u),
          r = (0.09 + 0.16 * Math.exp(-u * 28)) * (1 - u)
        p.y -= 0.29 * (1 - u)
        return p.add(V(r * Math.cos(a + u * 4), 0, r * Math.sin(a + u * 4)))
      },
      30,
      {
        width: 0.025,
        tint: i % 2 ? bark : silver,
        kind: 0,
        distance: 0,
        length: height + 0.29,
      },
    )
  }
  for (let layer = 0; layer < tiers; layer++) {
    const baseH = 0.12 + layer * 0.113,
      count = Math.round(6.6 - layer * 0.45)
    for (let arm = 0; arm < count; arm++) {
      const h = baseH + range(-0.035, 0.035),
        base = axis(h),
        a = (arm * tau) / count + layer * 2.17 + range(-0.21, 0.21)
      const len = radius(h) * range(0.79, 1.04),
        curl = range(-0.42, 0.4)
      const bone: Curve = (u) =>
        base
          .clone()
          .add(
            V(
              Math.sin(a + curl * u) * len * u,
              len * (0.13 * Math.sin(u * Math.PI) - 0.17 * u * u),
              Math.cos(a + curl * u) * len * u,
            ),
          )
      const rootDist = height * h + 0.29
      body.add(bone, 14, {
        width: 0.026 * (1 - 0.6 * h),
        tint: bark,
        kind: 0,
        distance: rootDist,
        length: len,
      })
      // Distinct fans overlap at the outer half of each bough. Every strand
      // has its own length and curvature, but shares the hub and growth direction.
      for (let fan = 0; fan < 3; fan++) {
        const join = 0.39 + fan * 0.2,
          hub = bone(join),
          heading = a + curl * join + (fan - 1) * 0.82 + range(-0.23, 0.23)
        const fanSize =
          (0.24 + 0.49 * len) * (1 - 0.1 * fan) * range(0.89, 1.16)
        const quantity = compact ? 24 : 36,
          lean = range(-0.62, 0.62),
          plume = range(0.82, 1.2)
        for (let n = 0; n < quantity; n++) {
          const v = (n + rand()) / quantity - 0.5,
            yaw = heading + v * 2.88
          const reach = fanSize * range(0.6, 1.11),
            bend = lean + range(-0.28, 0.28),
            arch = range(0.21, 0.46) * reach * plume,
            fall = range(0.19, 0.53) * reach
          const pitch = range(-0.06, 0.12),
            flip = range(0.1, 0.33) * reach
          const strand: Curve = (t) => {
            const angle =
              yaw +
              bend * t +
              0.19 * Math.sin(Math.PI * t) +
              v * 0.45 * t * t * t
            return hub
              .clone()
              .add(
                V(
                  Math.sin(angle) * reach * t,
                  arch * Math.sin(Math.PI * t) +
                    pitch * t -
                    fall * t * t +
                    flip * t ** 5,
                  Math.cos(angle) * reach * t,
                ),
              )
          }
          const bright = rand(),
            index =
              bright > 0.95
                ? 8
                : bright > 0.77
                  ? Math.floor(range(5, 8))
                  : Math.floor(range(0, 6))
          body.add(strand, compact ? 10 : 13, {
            width: reach * range(0.008, 0.029) * (index === 8 ? 0.65 : 1),
            tint: blue[index],
            kind: 1,
            distance: rootDist + join * len,
            length: reach,
          })
          for (let k = 0; k < (compact ? 2 : 3); k++) {
            const t = rand(),
              p = strand(t)
            p.x += range(-0.031, 0.031)
            p.y += range(-0.025, 0.06)
            p.z += range(-0.035, 0.035)
            const flare = rand() > 0.991
            foliage.push({
              p,
              color: glitter[Math.floor(range(0, 4))],
              size: flare ? range(0.11, 0.26) : range(0.009, 0.026),
              type: flare ? 2 : 0,
            })
          }
        }
      }
    }
  }
  // Translucent overlapping threads give the ribbon its airy cross section.
  for (let lane = -5; lane <= 5; lane++) {
    const tint = lane === 0 ? goldDust : pigment('#f6a84e')
    for (let section = 0; section < 52; section++) {
      const curve: Curve = (t) => {
        const u = (section + t) / 52,
          p = garlandPoint(u)
        const fold = 0.0095 * lane * (0.35 + 0.65 * Math.sin(u * Math.PI))
        p.y += fold * Math.cos(15 * u + 0.4)
        p.x += fold * Math.sin(15 * u)
        return p
      }
      gold.add(curve, 6, {
        width: lane === 0 ? 0.021 : 0.0105,
        tint,
        kind: 2,
        distance: (section / 52) * 26,
        length: 26 / 52,
        strength: lane === 0 ? 0.88 : 0.135,
      })
    }
  }
  const count = compact ? 390 : 720
  for (let i = 0; i < count; i++) {
    const u = (i + rand()) / count,
      p = garlandPoint(u)
    const length =
      (0.18 + 0.99 * (1 - u) ** 0.54) *
      range(0.36, 1.04) *
      (0.8 + 0.2 * Math.sin(26 * u + Math.sin(9 * u)))
    const drift = range(-0.047, 0.047),
      seed = rand()
    const fall: Curve = (t) =>
      p
        .clone()
        .add(V(drift * t * t, -length * t, 0.018 * Math.sin(t * 3 + seed) * t))
    gold.add(fall, 6, {
      width: range(0.0045, 0.0095),
      tint: pigment('#ffb453'),
      kind: 3,
      distance: u * 26,
      length,
      strength: range(0.76, 1.12),
    })
    for (let j = 0; j < 3; j++) {
      const q = fall(rand())
      thread.push({ p: q, color: goldDust, size: range(0.009, 0.025), type: 0 })
    }
    if (i % 13 === 0)
      thread.push({ p, color: goldDust, size: range(0.08, 0.23), type: 2 })
  }
  return {
    wood: body.mesh(time, spread, false),
    foil: gold.mesh(time, spread, true),
    foliage,
    thread,
  }
}
