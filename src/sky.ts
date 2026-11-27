import * as T from 'three'

// Bake low-frequency galactic dust once. A small texture keeps the procedural
// sky independent of the full-resolution particle pass.
function hash(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
function noise(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y)
  let u = x - a,
    v = y - b
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  return (
    (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) +
    (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v
  )
}
function field(x: number, y: number) {
  let sum = 0,
    amp = 0.55
  for (let i = 0; i < 6; i++) {
    sum += amp * noise(x, y)
    const a = x
    x = 1.84 * x + 0.82 * y + 17
    y = 1.84 * y - 0.82 * a + 9
    amp *= 0.49
  }
  return sum
}
export function nightSky(scene: T.Scene) {
  const w = 768,
    h = 512,
    bytes = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h
      const broad = field(u * 4.7 + 2, v * 3.6 + 3),
        grain = field(u * 38 + broad * 5, v * 27 + 8)
      const warp = (broad - 0.46) * 0.43
      const band = Math.exp(-((v - 0.17 - 0.64 * u + warp) ** 2) / 0.017)
      const cloud = Math.pow(
        Math.max(0, broad * 0.55 + grain * 0.68 - 0.38),
        1.35,
      )
      const mist = cloud * band,
        foot = cloud * Math.exp(-((v - 0.17 + warp * 0.32) ** 2) / 0.012)
      const d = hash(x, y) * 2.4
      const k = (y * w + x) * 4
      bytes[k] = 5 + 10 * broad + 53 * mist + 41 * foot + d
      bytes[k + 1] = 9 + 12 * broad + 67 * mist + 46 * foot + d
      bytes[k + 2] = 19 + 22 * broad + 124 * mist + 88 * foot + d
      bytes[k + 3] = 255
    }
  const tex = new T.DataTexture(bytes, w, h)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  const mat = new T.ShaderMaterial({
    uniforms: { map: { value: tex } },
    depthTest: false,
    depthWrite: false,
    vertexShader:
      'varying vec2 uvSky;void main(){uvSky=uv;gl_Position=vec4(position.xy, .999,1.);}',
    fragmentShader:
      'uniform sampler2D map;varying vec2 uvSky;void main(){gl_FragColor=vec4(texture2D(map,uvSky).rgb,1.);}',
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  quad.frustumCulled = false
  quad.renderOrder = -1000
  scene.add(quad)
  return tex
}

// A quarter-resolution bright pass and two separable Gaussian convolutions.
// The final pass leaves the original color samples intact under the glow.
export function softBloom(renderer: T.WebGLRenderer) {
  const sceneTarget = new T.WebGLRenderTarget(1, 1)
  sceneTarget.samples = Math.min(4, renderer.capabilities.maxSamples)
  const blurA = new T.WebGLRenderTarget(1, 1, { depthBuffer: false }),
    blurB = blurA.clone()
  const pass = new T.Scene(),
    cam = new T.Camera(),
    geom = new T.PlaneGeometry(2, 2)
  const vert =
    'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const filter = new T.ShaderMaterial({
    vertexShader: vert,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      map: { value: sceneTarget.texture },
      stepUV: { value: new T.Vector2() },
      threshold: { value: 1 },
    },
    fragmentShader: `uniform sampler2D map;uniform vec2 stepUV;uniform float threshold;varying vec2 p;
    vec3 readLight(vec2 uv){vec3 c=texture2D(map,uv).rgb;float l=dot(c,vec3(.26,.63,.11));return c*mix(1.,smoothstep(.45,.89,l),threshold);}
    void main(){vec3 c=readLight(p)*.227;
      c+=(readLight(p+1.385*stepUV)+readLight(p-1.385*stepUV))*.316;
      c+=(readLight(p+3.231*stepUV)+readLight(p-3.231*stepUV))*.0705;
      gl_FragColor=vec4(c,1.);}`,
  })
  const merge = new T.ShaderMaterial({
    vertexShader: vert,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      sceneMap: { value: sceneTarget.texture },
      glow: { value: blurB.texture },
      amount: { value: 0.55 },
    },
    fragmentShader: `uniform sampler2D sceneMap,glow;uniform float amount;varying vec2 p;void main(){vec3 c=texture2D(sceneMap,p).rgb;
      c+=texture2D(glow,p).rgb*amount*(1.-c*.55);gl_FragColor=vec4(c,1.);}`,
  })
  const quad = new T.Mesh(geom, filter)
  quad.frustumCulled = false
  pass.add(quad)
  return {
    resize(w: number, h: number) {
      sceneTarget.setSize(w, h)
      blurA.setSize(
        Math.max(1, Math.ceil(w / 4)),
        Math.max(1, Math.ceil(h / 4)),
      )
      blurB.setSize(blurA.width, blurA.height)
    },
    draw(scene: T.Scene, camera: T.Camera, focused: boolean) {
      renderer.setRenderTarget(sceneTarget)
      renderer.render(scene, camera)
      quad.material = filter
      filter.uniforms.map.value = sceneTarget.texture
      filter.uniforms.threshold.value = 1
      filter.uniforms.stepUV.value.set(1.5 / blurA.width, 0)
      renderer.setRenderTarget(blurA)
      renderer.render(pass, cam)
      filter.uniforms.map.value = blurA.texture
      filter.uniforms.threshold.value = 0
      filter.uniforms.stepUV.value.set(0, 1.5 / blurA.height)
      renderer.setRenderTarget(blurB)
      renderer.render(pass, cam)
      quad.material = merge
      merge.uniforms.amount.value = focused ? 0 : 0.7
      renderer.setRenderTarget(null)
      renderer.render(pass, cam)
    },
    dispose() {
      geom.dispose()
      filter.dispose()
      merge.dispose()
      sceneTarget.dispose()
      blurA.dispose()
      blurB.dispose()
    },
  }
}
