import * as T from 'three'
import { createMeteorShower } from './meteorShower'

// Paint the interstellar dust once. Coordinates are polar so elongated grains,
// dark lanes and star clusters follow the same winding curve at every radius.
const paint = `
  varying vec2 st;
  float hash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 cell=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
               mix(hash(cell+vec2(0,1)),hash(cell+1.),f.x),f.y);
  }
  float cloud(vec2 p) {
    return noise(p)*.53+noise(p*2.1+3.)*.27+noise(p*4.3-5.)*.14+noise(p*9.)*.06;
  }
  void main(){
    vec2 p=st*2.-1.;
    float r=length(p), a=atan(p.y,p.x);
    float curl=3.15*log(1.+4.*r);
    float warp=cloud(p*5.2)-.5;
    float phase=(a-curl-warp*.52)*4.;
    float ridge=.5+.5*cos(phase);
    float brush=cloud(vec2(r*37.,sin(phase)*3.3)+warp*3.);
    float knots=cloud(p*17.+vec2(brush,warp)*2.4);
    float arms=pow(ridge,2.5)*(.27+1.18*brush)*(.32+1.22*knots);
    float lane=pow(.5+.5*cos(phase-.71-warp*.78),18.);
    float fade=(1.-smoothstep(.68,1.,r))*smoothstep(.018,.17,r);
    vec3 silk=mix(vec3(.19,.25,.57),vec3(.66,.48,.79),smoothstep(.26,.72,knots));
    silk=mix(silk,vec3(.92,.75,.58),.71*exp(-3.4*r));
    vec3 armColor=silk*(.095+arms*1.23)*fade*(1.-lane*.78);
    float thread=pow(.5+.5*cos(phase+.32+warp*.93),34.);
    armColor+=vec3(.68,.47,.25)*thread*fade*smoothstep(.48,.74,brush)*.37;
    float rCore=length(p*vec2(1.,1.20));
    vec3 core=vec3(.82,.47,.22)*exp(-10.4*rCore)
             +vec3(1.,.89,.68)*exp(-30.*rCore);
    gl_FragColor=vec4(armColor+core,1.);
  }`

function paintArms(renderer: T.WebGLRenderer, compact: boolean) {
  const size = compact ? 768 : 1280
  const target = new T.WebGLRenderTarget(size, size, {depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter})
  const scene = new T.Scene()
  const material = new T.ShaderMaterial({
    vertexShader: 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: paint,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  scene.add(quad)
  const previous = renderer.getRenderTarget()
  try {
    renderer.setRenderTarget(target)
    renderer.render(scene, new T.Camera())
  } finally {
    renderer.setRenderTarget(previous)
    quad.geometry.dispose()
    material.dispose()
  }
  return target
}

export function createGalaxy(scene: T.Scene, renderer: T.WebGLRenderer, compact: boolean, showMeteors = true) {
  const view = new T.Group(), disk = new T.Group()
  scene.add(view)
  view.add(disk)
  const meteors = showMeteors ? createMeteorShower(compact) : undefined
  if (meteors) view.add(meteors.mesh)
  view.visible = false
  const steering = {value:new T.Vector2()}
  // Outer arms lag behind the core, like a ribbon turning in a current.
  // Both the paint and its stars bend in the same view-space field.
  const bend = `uniform vec2 steering;
    vec4 flowPosition(vec3 p){
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float rim=smoothstep(.2,5.5,length(p.xy));
      mv.xy-=steering*rim*(.55+.18*rim);
      return mv;
    }`
  const mist = new T.ShaderMaterial({
    uniforms: { pigment: {value: null as T.Texture | null}, reveal: {value: 0}, steering },
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: bend+'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*flowPosition(position);}',
    fragmentShader: `varying vec2 st;uniform sampler2D pigment;uniform float reveal;
      void main(){
        vec3 light=texture2D(pigment,st).rgb;
        float coverage=max(max(light.r,light.g),light.b);
        if(coverage<.003)discard;
        gl_FragColor=vec4(light/coverage,coverage*reveal);
      }`,
  })
  const diameter = 11.4
  const sheet = new T.Mesh(new T.PlaneGeometry(diameter, diameter, 28, 28), mist)
  sheet.renderOrder = -4
  disk.add(sheet)

  let seed = 20261225
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const positions: number[] = [], traits: number[] = []
  const count = compact ? 10500 : 20500
  for (let i = 0; i < count; i++) {
    const radius = (rand()+rand())*.48
    const angle = (i%4)*Math.PI*.5 + 3.15*Math.log(1+4*radius)
      + (rand()+rand()+rand()-1.5)*(.16+.32*(1-radius)) + .07*Math.sin(radius*15+i%4)
    const r = radius*diameter*.5
    positions.push(r*Math.cos(angle), r*Math.sin(angle), (rand()+rand()-1)*(.10+.32*(1-radius)**3))
    traits.push(rand(), rand(), rand(), i%17 === 0 ? 1 : 0)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('trait', new T.Float32BufferAttribute(traits,4))
  const stars = new T.ShaderMaterial({
    uniforms: {clock:{value:0}, reveal:{value:0}, pixelScale:{value:1}, travel:{value:0}, steering},
    depthWrite:false, transparent:true, blending:T.AdditiveBlending,
    vertexShader: bend+`attribute vec4 trait;uniform float clock,reveal,pixelScale,travel;
      varying vec3 tint;varying float shine,facet;
      void main(){
        vec4 mv=flowPosition(position);
        float loop=fract(trait.y+travel*(.8+.45*trait.z));
        float flight=trait.w*loop*loop;
        float angle=.38*flight;
        mv.xy=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*mv.xy;
        mv.y+=flight*.37*sin(trait.x*18.+loop*2.);
        mv.z=mix(mv.z,-.25,flight);
        mv.xy+=steering*flight*(1.-flight)*1.35;
        gl_Position=projectionMatrix*mv;
        float beacon=pow(trait.x,17.);
        float size=(.004+.008*trait.z+.043*beacon)*(1.+flight*2.4);
        gl_PointSize=clamp(size*pixelScale/max(.25,-mv.z),.84,42.);
        tint=mix(vec3(.55,.63,.97),vec3(.85,.71,.97),trait.y);
        if(trait.z>.76) tint=mix(vec3(.95,.71,.44),vec3(1.,.94,.8),trait.y);
        float edge=mix(1.,smoothstep(.0,.12,loop)*(1.-smoothstep(.90,1.,loop)),trait.w);
        shine=reveal*edge*(.20+.66*trait.z+beacon*.65)*(.88+.12*sin(clock*(.6+trait.y)+trait.x*50.));
        facet=max(step(.965,trait.x),trait.w*step(.79,trait.x));
      }`,
    fragmentShader:`varying vec3 tint;varying float shine,facet;
      void main(){vec2 q=abs(gl_PointCoord*2.-1.);float d=length(q);
        float glow=exp(-5.*d*d)*(1.-smoothstep(.68,1.,d));
        float rays=exp(-23.*min(q.x,q.y))*pow(max(0.,1.-max(q.x,q.y)),1.5);
        gl_FragColor=vec4(tint,(glow+facet*rays*.62)*shine);
      }`,
  })
  const grains=new T.Points(geometry,stars)
  grains.frustumCulled=false
  disk.add(grains)
  let atlas: T.WebGLRenderTarget | undefined
  let clock=0, travel=0
  return {
    update(dt:number, spread:number, gathering:boolean, pixels:number, yaw:number, tilt:number, aspect:number, gentle:boolean, aim:T.Vector2) {
      view.visible = spread > .015
      meteors?.update(dt, spread, aspect, gentle, aim)
      if (!view.visible) return
      if (!atlas) {
        atlas=paintArms(renderer,compact)
        mist.uniforms.pigment.value=atlas.texture
      }
      clock += dt*(gentle ? .22 : 1)
      steering.value.copy(aim).multiplyScalar(spread)
      travel += dt*spread*(gentle ? .009 : .060)*(gathering ? -1 : 1)
      const reveal=T.MathUtils.smoothstep(spread,.09,.88)
      view.scale.setScalar((.64+.36*Math.min(1,aspect/1.1))*(.42+.58*spread))
      view.rotation.set(-.97+.46*tilt,.17*Math.sin(yaw),.28,'ZXY')
      disk.rotation.z=.18*yaw+.021*clock
      mist.uniforms.reveal.value=reveal
      stars.uniforms.reveal.value=reveal
      stars.uniforms.clock.value=clock
      stars.uniforms.travel.value=travel
      stars.uniforms.pixelScale.value=pixels
    },
    releaseAtlas() { atlas?.dispose(); atlas=undefined; mist.uniforms.pigment.value=null },
  }
}
