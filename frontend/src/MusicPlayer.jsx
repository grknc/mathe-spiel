import { useEffect, useRef, useState } from 'react'

// "Oiia oiia" spinning cat — fast chiptune loop
// ~190 BPM, 8th note ≈ 158 ms  →  note 128ms + gap 30ms
const N = 128  // note on
const G = 30   // gap

// Frequencies
const G4=392, A4=440, B4=494,
      C5=523, D5=587, E5=659, F5=698, G5=784

const NOTES = [
  // ── Phrase 1: oiia ascending bounce ──────────────────────────────────────
  [G4,N],[0,G], [G4,N],[0,G], [A4,N],[0,G], [B4,N],[0,G],
  [C5,N],[0,G], [B4,N],[0,G], [A4,N],[0,G], [G4,N*2],[0,G*2],
  // ── Phrase 2: oiia peak ───────────────────────────────────────────────────
  [B4,N],[0,G], [C5,N],[0,G], [D5,N],[0,G], [E5,N],[0,G],
  [D5,N],[0,G], [C5,N],[0,G], [B4,N],[0,G], [G4,N*2],[0,G*2],
  // ── Phrase 3: spinning down ───────────────────────────────────────────────
  [E5,N],[0,G], [D5,N],[0,G], [C5,N],[0,G], [B4,N],[0,G],
  [A4,N],[0,G], [G4,N],[0,G], [A4,N],[0,G], [B4,N*2],[0,G*2],
  // ── Phrase 4: oiia climax then drop ──────────────────────────────────────
  [G5,N],[0,G], [F5,N],[0,G], [E5,N],[0,G], [D5,N],[0,G],
  [C5,N],[0,G], [B4,N],[0,G], [G4,N],[0,G], [G4,N*2],[0,G*4],
]

const TOTAL_MS = NOTES.reduce((s, [, d]) => s + d, 0)

function scheduleMelody(ctx, startTime) {
  let t = startTime
  for (const [freq, durMs] of NOTES) {
    const dur = durMs / 1000
    if (freq > 0) {
      const osc  = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.type = 'square'
      osc.frequency.value = freq

      // Slight vibrato for the "cat" feel
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 6
      lfoGain.gain.value = 4
      lfo.connect(lfoGain)
      lfoGain.connect(osc.frequency)
      lfo.start(t)
      lfo.stop(t + dur)

      gain.gain.setValueAtTime(0.08, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur - 0.01)
      osc.start(t)
      osc.stop(t + dur)
    }
    t += durMs / 1000
  }
}

export default function MusicPlayer() {
  const [playing, setPlaying] = useState(false)
  const ctxRef    = useRef(null)
  const loopTimer = useRef(null)

  const toggle = () => {
    if (playing) {
      clearInterval(loopTimer.current)
      ctxRef.current?.close()
      ctxRef.current = null
      setPlaying(false)
    } else {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      ctxRef.current = ctx
      scheduleMelody(ctx, ctx.currentTime)
      loopTimer.current = setInterval(() => {
        if (ctxRef.current)
          scheduleMelody(ctxRef.current, ctxRef.current.currentTime + 0.05)
      }, TOTAL_MS)
      setPlaying(true)
    }
  }

  useEffect(() => () => {
    clearInterval(loopTimer.current)
    ctxRef.current?.close()
  }, [])

  return (
    <button className="btn-music" onClick={toggle} title={playing ? 'Musik aus' : 'Musik an'}>
      {playing ? '🐱🔇' : '🐱🎵'}
    </button>
  )
}
