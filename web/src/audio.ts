import type { Snapshot } from './sim-port'

// All sound is local presentation. Start only after a gesture and never sample
// audio time for gameplay. One master bus handles hiding, pause and mute.
export function soundscape() {
  let ctx: AudioContext | undefined,
    bus: GainNode,
    air: GainNode,
    motor: OscillatorNode,
    engine: GainNode
  let enabled = true,
    paused = false,
    beat = 0,
    nextNote = 0,
    nextStep = 0,
    nextHorn = 0
  const key = 'nairobi-life:sound'
  try {
    enabled = localStorage.getItem(key) !== 'off'
  } catch {}
  function volume() {
    if (!ctx) return
    bus.gain.setTargetAtTime(
      enabled && !paused && !document.hidden ? 0.35 : 0,
      ctx.currentTime,
      0.018,
    )
    if (!enabled || paused || document.hidden) window.speechSynthesis?.cancel()
  }
  function unlock() {
    if (!enabled || !window.AudioContext) return
    if (!ctx) {
      ctx = new AudioContext()
      bus = ctx.createGain()
      bus.connect(ctx.destination)
      air = ctx.createGain()
      air.gain.value = 0.01
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource()
      noise.buffer = buffer
      noise.loop = true
      const filter = ctx.createBiquadFilter()
      filter.frequency.value = 3200
      noise.connect(filter).connect(air).connect(bus)
      noise.start()
      motor = ctx.createOscillator()
      motor.type = 'triangle'
      motor.frequency.value = 63
      engine = ctx.createGain()
      engine.gain.value = 0
      motor.connect(engine).connect(bus)
      motor.start()
      volume()
    }
    if (ctx.state === 'suspended') void ctx.resume()
  }
  document.addEventListener('visibilitychange', volume)
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  function tone(
    hz: number,
    duration: number,
    level = 0.14,
    delay = 0,
    end = hz,
    type: OscillatorType = 'sine',
  ) {
    if (!ctx || !enabled || paused) return
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    const t = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(level, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(bus)
    osc.start(t)
    osc.stop(t + duration + 0.01)
  }
  function cue(id: string) {
    if (id === 'error') tone(185, 0.22, 0.21, 0, 85)
    else if (id === 'pay') {
      ;[523, 659, 784, 1047].forEach((n, i) => tone(n, 0.32, 0.2, i * 0.07))
    } else if (id === 'coin') {
      tone(1510, 0.19)
      tone(2100, 0.13, 0.09, 0.04)
    } else if (id === 'door') {
      tone(120, 0.22, 0.38, 0, 46)
      tone(112, 0.2, 0.29, 0.12, 59)
    } else if (id === 'water') {
      ;[400, 650, 540, 750].forEach((n, i) => tone(n, 0.11, 0.08, i * 0.05, n * 1.5))
    } else tone(720, 0.09, 0.085, 0, 430)
  }
  window.addEventListener('click', (e) => {
    if ((e.target as Element)?.closest?.('button')) cue('tap')
  })
  return {
    enabled: () => enabled,
    toggle() {
      enabled = !enabled
      try {
        localStorage.setItem(key, enabled ? 'on' : 'off')
      } catch {}
      unlock()
      volume()
    },
    pause(value: boolean) {
      paused = value
      volume()
    },
    cue,
    call(text: string) {
      if (!enabled || !window.speechSynthesis || document.hidden) return
      const voice = speechSynthesis
        .getVoices()
        .find((v) => v.localService && v.lang.startsWith('en'))
      if (!voice) return
      const line = new SpeechSynthesisUtterance(text)
      line.voice = voice
      line.volume = 0.45
      speechSynthesis.cancel()
      speechSynthesis.speak(line)
    },
    frame(s: Snapshot, walking: boolean, jog: boolean) {
      if (!ctx || !enabled || paused) return
      const time = ctx.currentTime
      const rain = s.weather === 'rain'
      const road = Math.abs(s.player.zCm - 5000)
      const near = !s.shop && !s.inside && road < 1100
      const kiosk = !!s.shop || Math.hypot(s.player.xCm - 6500, s.player.zCm - 3000) < 1200
      air.gain.setTargetAtTime(
        rain ? (s.inside ? 0.025 : 0.135) : s.inside ? 0.002 : 0.014,
        time,
        0.25,
      )
      engine.gain.setTargetAtTime(s.riding ? 0.16 : near ? 0.038 : 0, time, 0.12)
      motor.frequency.setTargetAtTime(58 + Math.sin(time) * 7 + Math.sin(time * 8) * 2, time, 0.08)
      if (walking && time > nextStep) {
        tone(jog ? 121 : 97, 0.11, 0.21, 0, 42, 'triangle')
        nextStep = time + (jog ? 0.255 : 0.39)
      }
      if (near && time > nextHorn && s.transit.phase < 18) {
        tone(347, 0.37, 0.11, 0, 345, 'triangle')
        tone(422, 0.32, 0.1, 0.05, 419, 'triangle')
        nextHorn = time + 12
      }
      if (kiosk && time > nextNote) {
        const note = [
          64, 0, 67, 69, 0, 71, 67, 0, 62, 64, 0, 67, 0, 62, 59, 0, 60, 0, 64, 67, 69, 0, 67, 64,
          62, 0, 59, 62, 0, 67, 64, 0,
        ][beat]
        if (note)
          tone(
            440 * 2 ** ((note - 69) / 12),
            0.37,
            0.105,
            0,
            440 * 2 ** ((note - 69) / 12),
            'triangle',
          )
        if (beat % 4 === 0)
          tone([82.41, 98, 73.42, 98, 65.41, 82.41, 73.42, 98][beat / 4], 0.54, 0.18)
        if (beat % 4 === 2) tone(160, 0.11, 0.12, 0, 72)
        beat = (beat + 1) % 32
        nextNote = time + 0.235
      }
    },
  }
}
