import { Color, MathUtils } from 'three'

const defaults = { base: '#247858', tip: '#bce6a1' }
type End = keyof typeof defaults
const storageKey = 'starlit-pines.needle-colors'
const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s)
const selected = { ...defaults }
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
  if (isHex(saved?.base) && isHex(saved?.tip)) Object.assign(selected, { base: saved.base, tip: saved.tip })
} catch { /* Storage is optional in private browsing. */ }

// Store display-space pigments, as the needle shaders write directly to the canvas.
const stops = ['#247858', '#398e62', '#59ab70', '#84c788', '#bce6a1']
const channels = ['r', 'g', 'b'] as const
const displayColor = (hex: string) => new Color(hex).convertLinearToSRGB()
export const needleUniforms = { needleStops: { value: stops.map(displayColor) } }
function updateStops() {
  const base = displayColor(selected.base), tip = displayColor(selected.tip)
  const originalBase = displayColor(defaults.base), originalTip = displayColor(defaults.tip)
  // Each original pine tone supplies a monotone blend weight for each channel.
  // For neutral ramps use a common weight so gray stays gray.
  const chroma = Math.max(...[base, tip].map(c =>
    Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)))
  const colorWeight = Math.min(1, chroma / .25)
  stops.forEach((hex, index) => {
    const reference = displayColor(hex)
    const weights = channels.map(ch =>
      (reference[ch] - originalBase[ch]) / (originalTip[ch] - originalBase[ch]))
    const average = (weights[0] + weights[1] + weights[2]) / 3
    const result = needleUniforms.needleStops.value[index]
    channels.forEach((ch, i) => {
      result[ch] = MathUtils.lerp(base[ch], tip[ch], MathUtils.lerp(average, weights[i], colorWeight))
    })
  })
}
updateStops()

export const needleGradientShader = `
  uniform vec3 needleStops[5];
  vec3 needleTint(float h) {
    float t = clamp(h, 0., 1.) * 4.;
    int i = min(int(t), 3);
    return mix(needleStops[i], needleStops[i + 1], t - float(i));
  }`

export function midNeedleTint() { return needleUniforms.needleStops.value[2].clone() }

export function connectNeedleControls(panel: HTMLElement) {
  const find = <T extends HTMLElement>(id: string) => panel.querySelector<T>('#' + id)!
  const pads = { base: find('needle-base'), tip: find('needle-tip') }
  const hex = find<HTMLInputElement>('needle-hex')
  const sliders = ['h','s','l'].map(key => find<HTMLInputElement>('needle-' + key))
  let active: End = 'base'
  const hsl = { h: 0, s: 0, l: 0 }

  function render() {
    for (const end of ['base', 'tip'] as const) {
      document.documentElement.style.setProperty('--needle-' + end, selected[end])
      pads[end].setAttribute('aria-pressed', String(end === active))
    }
    hex.value = selected[active]
    const hue = hsl.h * 360
    const light = hsl.l * 100
    const sat = hsl.s * 100
    sliders[1].style.setProperty('--track', `linear-gradient(to right, hsl(${hue} 0% ${light}%), hsl(${hue} 100% ${light}%))`)
    sliders[2].style.setProperty('--track', `linear-gradient(to right, #111, hsl(${hue} ${sat}% 50%), white)`)
    sliders.forEach((slider, i) => {
      const value = [hsl.h, hsl.s, hsl.l][i]
      slider.value = String(Math.round(value * (i === 0 ? 360 : 100)))
      slider.nextElementSibling!.textContent = slider.value + (i === 0 ? '°' : '%')
    })
  }
  function sync() {
    displayColor(selected[active]).getHSL(hsl)
    render()
  }
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(selected)) } catch { /* Optional. */ }
  }
  function apply(value: string) {
    selected[active] = value
    updateStops()
  }
  for (const end of ['base','tip'] as const) pads[end].onclick = () => { active = end; sync() }
  for (const slider of sliders) {
    slider.oninput = () => {
      hsl.h = +sliders[0].value / 360
      hsl.s = +sliders[1].value / 100
      hsl.l = +sliders[2].value / 100
      const color = new Color().setHSL(hsl.h, hsl.s, hsl.l)
      apply('#' + color.convertSRGBToLinear().getHexString())
      render()
    }
    slider.onchange = persist
  }
  hex.oninput = () => {
    const value = '#' + hex.value.trim().replace(/^#/, '').toLowerCase()
    if (isHex(value)) { apply(value); sync(); persist() }
  }
  hex.onblur = () => { hex.value = selected[active] }
  find('needle-reset').onclick = () => { Object.assign(selected, defaults); updateStops(); sync(); persist() }
  sync()
}
