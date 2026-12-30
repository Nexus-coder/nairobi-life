import { clamp } from './move'
export function controls(canvas: HTMLCanvasElement, toggle: (panel: 'pause' | 'map') => void) {
  const keys = new Set<string>()
  const stick = document.getElementById('stick')!
  let left = -1,
    right = -1,
    x = 0,
    y = 0,
    ox = 0,
    oy = 0,
    sx = 0,
    sy = 0
  const state = {
    yaw: Math.atan2(1, 0.115),
    rise: 0.4,
    drag: false,
    reset() {
      keys.clear()
      left = right = -1
      sx = sy = 0
      state.drag = false
      stick.hidden = true
    },
    axes() {
      const held = (a: string, b: string) => +(keys.has(a) || keys.has(b))
      const side = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + sx
      const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') + sy
      const n = Math.hypot(side, forward) || 1
      const jog = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(sx, sy) > 0.8
      return { side: side / n, forward: forward / n, jog }
    },
  }
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if ((e.code === 'Escape' || e.code === 'KeyM') && !e.repeat)
      toggle(e.code === 'KeyM' ? 'map' : 'pause')
    keys.add(e.code)
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', state.reset)
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth / 2 && left === -1) {
      left = e.pointerId
      ox = e.clientX
      oy = e.clientY
      stick.style.left = ox + 'px'
      stick.style.top = oy + 'px'
      stick.hidden = false
      stick.style.setProperty('--x', '0px')
      stick.style.setProperty('--y', '0px')
    } else if (right === -1) {
      right = e.pointerId
      x = e.clientX
      y = e.clientY
      state.drag = true
    }
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId === left) {
      const dx = e.clientX - ox,
        dy = e.clientY - oy,
        n = Math.max(50, Math.hypot(dx, dy))
      sx = dx / n
      sy = -dy / n
      if (Math.hypot(sx, sy) < 0.14) sx = sy = 0
      stick.style.setProperty('--x', sx * 42 + 'px')
      stick.style.setProperty('--y', -sy * 42 + 'px')
    }
    if (e.pointerId === right) {
      state.yaw -= (e.clientX - x) * 0.006
      state.rise = clamp(state.rise + (e.clientY - y) * 0.004, 0.08, 1.25)
      x = e.clientX
      y = e.clientY
    }
  }
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === left) {
      left = -1
      sx = sy = 0
      stick.hidden = true
    }
    if (e.pointerId === right) {
      right = -1
      state.drag = false
    }
  }
  return state
}
