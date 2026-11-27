import * as T from 'three'

// One instanced quad per streak. All lengths use viewport diagonals so the
// taper and the circular silver head keep their proportions on portrait screens.
export function createMeteorShower(compact: boolean) {
  const geometry = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry(1, 1)
  geometry.index = quad.index
  geometry.setAttribute('position', quad.getAttribute('position'))
  geometry.setAttribute('uv', quad.getAttribute('uv'))

  let state = 122512
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  const traits: number[] = []
  const count = compact ? 172 : 260
  for (let i = 0; i < count; i++)
    traits.push(random(), random() * Math.PI * 2, random() ** 2, -1)
  for (let comet = 0; comet < 3; comet++) {
    traits.push(comet, 0, 0, 0)
    for (let chip = 1; chip <= (compact ? 13 : 21); chip++)
      traits.push(comet, random(), random(), chip)
  }
  geometry.setAttribute('trait', new T.InstancedBufferAttribute(new Float32Array(traits), 4))
  geometry.instanceCount = traits.length / 4
  const uniforms = { time: {value: 0}, reveal: {value: 0}, aspect: {value: 1}, aim: {value: new T.Vector2()} }
  const material = new T.ShaderMaterial({
    uniforms, blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `
      attribute vec4 trait;
      uniform float time, reveal, aspect;
      uniform vec2 aim;
      varying vec2 st;
      varying float opacity, ratio;
      float hash(float n) { return fract(sin(n*12.9898+7.13)*4375.5453); }
      void main() {
        vec2 screen = normalize(vec2(aspect,1.));
        vec2 origin = (.5*vec2(.14,.22) + .32*aim)*screen;
        float tail, width, light;
        vec2 head, dir;
        if (trait.w < 0.) {
          float speed = .081 + .125*hash(trait.y);
          float p = fract(trait.x + time*speed);
          float depth = .55 + 1.60*trait.z;
          dir = vec2(cos(trait.y), sin(trait.y));
          head = origin + dir*(.016 + .94*p*p);
          tail = (.004 + .155*p*p)*depth;
          width = .00065 + .0039*p*depth;
          light = smoothstep(0.,.13,p)*(1.-smoothstep(.86,1.,p))*(.20+.73*p);
        } else {
          // A short group passes every twelve seconds with a different route.
          float beat = time + 8.6 - trait.x*1.04;
          float cycle = floor(beat/12.);
          float p = clamp(mod(beat,12.)/2.75,0.,1.);
          float seed = cycle*19. + trait.x*3.;
          float side = hash(cycle+2.) < .5 ? -1. : 1.;
          vec2 route = vec2(side*(.85+.33*hash(seed)), -.20-.42*hash(seed+1.))*screen;
          dir = normalize(route);
          vec2 normal = vec2(-dir.y,dir.x);
          float travel = p*(.58+.42*p);
          head = (.12*aim + vec2(-side*.49, .18+.27*(hash(seed+4.)-.5)))*screen + route*travel;
          tail = .030 + .145*travel;
          width = .0040 + .008*travel;
          light = smoothstep(0.,.16,p)*(1.-smoothstep(.82,1.,p));
          if (trait.w > 0.) {
            // Loose flakes peel away, lag behind the head and catch the light.
            float age = fract(trait.y+p*(1.1+.6*trait.z));
            head -= dir*tail*(.03+1.43*age);
            head += normal*(trait.z-.5)*(.002+.040*age*age)*(.4+travel);
            tail *= .018+.088*(1.-age);
            width *= .13+.20*trait.z;
            light *= smoothstep(0.,.13,age)*(1.-age)*(.55+.45*pow(sin(age*8.+trait.w),2.));
          }
        }
        ratio = tail/width;
        st = vec2(mix(-ratio,1.,uv.x), 2.*uv.y-1.);
        vec2 point = head + width*(dir*st.x + vec2(-dir.y,dir.x)*st.y);
        opacity = light*reveal;
        gl_Position = vec4(2.*point/screen,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying float opacity, ratio;
      void main() {
        float along = clamp(1.+st.x/ratio,0.,1.);
        float taper = .038+.13*along;
        float thread = exp(-abs(st.y)/taper)*along*along*(1.-smoothstep(-.03,.08,st.x));
        float r2 = dot(st,st);
        float hot = exp(-r2*32.);
        float glow = exp(-r2*4.)*.35;
        vec3 silver = mix(vec3(.58,.72,.95),vec3(.97,.98,1.),max(along*.73,hot));
        gl_FragColor = vec4(silver,opacity*(thread*.78+hot+glow));
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 8
  return {
    mesh,
    update(dt: number, spread: number, aspect: number, gentle: boolean, aim: T.Vector2) {
      mesh.visible = spread > .55
      if (!mesh.visible) {
        uniforms.time.value = 0
        return
      }
      uniforms.time.value += dt*(gentle ? .22 : 1)
      uniforms.reveal.value = T.MathUtils.smoothstep(spread,.55,.98)*(gentle ? .58 : 1)
      uniforms.aspect.value = aspect
      uniforms.aim.value.copy(aim)
    },
  }
}
