// Synthesised interaction sounds (Web Audio API): no audio files, and nothing plays unless the user enabled sound.
let ctx
function ac() {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function crystal() {
  try {
    const c = ac(), t = c.currentTime
    ;[1318.5, 1975.5, 2637].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain()
      o.type = 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.045 / (i + 1), t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.65)
    })
  } catch { /* audio unavailable */ }
}

export function whoosh() {
  try {
    const c = ac(), t = c.currentTime, len = 0.7
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + len)
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    src.connect(f).connect(g).connect(c.destination); src.start(t)
  } catch { /* audio unavailable */ }
}
