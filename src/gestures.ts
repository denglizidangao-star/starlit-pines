import type {
  HandLandmarker,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'

type Pt = Pick<NormalizedLandmark, 'x' | 'y' | 'z'>
const distance = (a: Pt, b: Pt) =>
  Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.55)
function jointAngle(a: Pt, b: Pt, c: Pt) {
  const u = [a.x - b.x, a.y - b.y, (a.z - b.z) * 0.55],
    v = [c.x - b.x, c.y - b.y, (c.z - b.z) * 0.55]
  return (
    (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) /
    (Math.hypot(...u) * Math.hypot(...v) + 1e-8)
  )
}
export function poseOf(p: Pt[], latched: boolean) {
  const scale = Math.max(0.025, distance(p[0], p[9]), distance(p[5], p[17]))
  const pinched = distance(p[4], p[8]) / scale < (latched ? 0.39 : 0.25)
  let stretched = 0,
    curled = 0
  for (const i of [5, 9, 13, 17]) {
    const angle = jointAngle(p[i], p[i + 1], p[i + 3])
    if (
      angle < -0.68 &&
      distance(p[0], p[i + 3]) > distance(p[0], p[i + 1]) * 1.08
    )
      stretched++
    if (
      angle > -0.32 ||
      distance(p[0], p[i + 3]) < distance(p[0], p[i + 1]) * 0.95
    )
      curled++
  }
  if (curled === 4 && distance(p[8], p[9]) < scale * 0.67 && !latched)
    return 'fist'
  if (pinched) return 'pinch'
  if (stretched === 4) return 'open'
  if (curled >= 3 && stretched === 0) return 'fist'
  return 'move'
}
interface Actions {
  mode: (scatter: boolean) => void
  rotate: (delta: number) => void
  notify: (s: string) => void
}
export function connectHands(actions: Actions) {
  const button = document.querySelector<HTMLButtonElement>('#gestures')!,
    label = button.querySelector('span')!
  const panel = document.querySelector<HTMLElement>('#camera-panel')!,
    video = panel.querySelector('video')!,
    status = panel.querySelector<HTMLElement>('#cam-status')!
  const cursor = document.querySelector<HTMLElement>('#cursor')!
  let generation = 0,
    active = false,
    stream: MediaStream | undefined,
    model: HandLandmarker | undefined,
    raf = 0
  function stop() {
    ++generation
    active = false
    cancelAnimationFrame(raf)
    stream?.getTracks().forEach((t) => t.stop())
    stream = undefined
    video.pause()
    video.srcObject = null
    model?.close()
    model = undefined
    panel.hidden = true
    cursor.hidden = true
    label.textContent = '开启手势'
    button.setAttribute('aria-pressed', 'false')
  }
  async function start() {
    if (active) {
      stop()
      return
    }
    const id = ++generation
    active = true
    panel.hidden = false
    status.textContent = '正在申请摄像头权限…'
    label.textContent = '关闭手势'
    button.setAttribute('aria-pressed', 'true')
    let step = 'camera'
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error('此浏览器无法访问摄像头，请使用 localhost 或 HTTPS。')
      const input = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 480 },
          height: { ideal: 360 },
        },
        audio: false,
      })
      if (id !== generation) {
        input.getTracks().forEach((t) => t.stop())
        return
      }
      stream = input
      video.srcObject = input
      await video.play()
      if (id !== generation) return
      step = 'model'
      status.textContent = '正在加载本地手势模型…'
      const { FilesetResolver, HandLandmarker } = await import(
        '@mediapipe/tasks-vision'
      )
      const files = await FilesetResolver.forVisionTasks(new URL('./wasm', document.baseURI).href)
      if (id !== generation) return
      const detector = await HandLandmarker.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: new URL('./hand_landmarker.task', document.baseURI).href,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minTrackingConfidence: 0.5,
      })
      if (id !== generation) {
        detector.close()
        return
      }
      model = detector
      status.textContent = '请将手掌放入画面'
      actions.notify('张掌散开 · 握拳聚拢 · 半握平移旋转')
      input.getVideoTracks()[0].onended = () => {
        if (id === generation) {
          stop()
          actions.notify('摄像头已断开，仍可使用鼠标或触控。')
        }
      }
      let lastTime = -1,
        lastRun = 0,
        candidate = '',
        count = 0,
        latched = false,
        released = 0,
        px = 0.5,
        py = 0.5,
        handX = 0,
        hasHand = false
      const track = (now: number) => {
        if (id !== generation) return
        if (
          now - lastRun > 73 &&
          video.readyState >= 2 &&
          lastTime !== video.currentTime
        ) {
          lastRun = now
          lastTime = video.currentTime
          try {
            const p = detector.detectForVideo(video, now).landmarks[0]
            if (!p) {
              hasHand = false
              cursor.hidden = true
              candidate = ''
              count = 0
              released = 0
              status.textContent = '等待手掌 · 场景保持'
            } else {
              const x = 1 - (p[4].x + p[8].x) / 2,
                y = (p[4].y + p[8].y) / 2
              px = hasHand ? px + (x - px) * 0.45 : x
              py = hasHand ? py + (y - py) * 0.45 : y
              cursor.style.left = px * 100 + '%'
              cursor.style.top = py * 100 + '%'
              cursor.hidden = false
              const pose = poseOf(p, latched),
                palm = 1 - p[9].x
              if (pose === candidate) count++
              else {
                candidate = pose
                count = 1
              }
              if (pose === 'pinch') released = 0
              else if (++released >= 3) latched = false
              if (count >= 3) {
                if (pose === 'pinch' && !latched) {
                  latched = true
                } else if ((pose === 'open' || pose === 'fist') && count === 3)
                  actions.mode(pose === 'open')
                else if (pose === 'move' && hasHand && !latched)
                  actions.rotate(
                    Math.max(-0.08, Math.min(0.08, palm - handX)) * 3.5,
                  )
                status.textContent = {
                  pinch: '捏合 · 保持场景',
                  open: '张掌 · 星云形态',
                  fist: '握拳 · 树形态',
                  move: '半握 · 左右旋转',
                }[pose]
              }
              handX = palm
              hasHand = true
            }
          } catch {
            stop()
            actions.notify('手势识别中断，可重新开启。鼠标与触控仍可使用。')
            return
          }
        }
        raf = requestAnimationFrame(track)
      }
      raf = requestAnimationFrame(track)
    } catch (err) {
      if (id !== generation) return
      const e = err as Error
      stop()
      const msgs: Record<string, string> = {
        NotAllowedError: '摄像头权限被拒绝，请在浏览器地址栏允许访问。',
        NotFoundError: '未找到摄像头，请连接设备后重试。',
        NotReadableError: '摄像头被占用或无法读取，请检查设备。',
      }
      actions.notify(
        step === 'model'
          ? '本地手势模型加载失败，请刷新重试。鼠标仍可使用。'
          : (msgs[e.name] || e.message || '摄像头不可用。') + ' 鼠标仍可使用。',
      )
    }
  }
  button.addEventListener('click', start)
  return stop
}
