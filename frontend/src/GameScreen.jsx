import { useState, useEffect, useCallback, useRef } from 'react'
import { useSpeech } from './SpeechHandler'
import LevelUp from './LevelUp'
import MusicPlayer from './MusicPlayer'

const API = '/api'

async function fetchJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/** Generate 3 wrong answers + 1 correct, shuffled */
function generateChoices(correct, num1, num2) {
  const wrong = new Set()
  const offsets = [-4, -3, -2, -1, 1, 2, 3, 4, num1, num2, num1 + num2, Math.abs(num1 - num2)]
  for (const o of offsets) {
    const v = correct + o
    if (v > 0 && v !== correct && v <= 120) wrong.add(v)
  }
  const three = [...wrong].sort(() => Math.random() - 0.5).slice(0, 3)
  return [...three, correct].sort(() => Math.random() - 0.5)
}

export default function GameScreen({ onReset }) {
  const [question,    setQuestion]    = useState(null)
  const [choices,     setChoices]     = useState([])
  const [phase,       setPhase]       = useState('loading') // loading | question | checking | result | error
  const [selected,    setSelected]    = useState(null)   // which button was clicked
  const [result,      setResult]      = useState(null)
  const [stats,       setStats]       = useState(null)
  const [showLevelUp, setShowLevelUp] = useState(false)
  const [xpAnim,      setXpAnim]      = useState(false)
  const [, setBackendError]= useState(false)
  const nextTimer    = useRef(null)
  const levelingUp  = useRef(false)

  const { speak, isSpeaking } = useSpeech()

  useEffect(() => {
    loadStats()
    loadQuestion()
    return () => clearTimeout(nextTimer.current)
  }, [])

  const loadStats = async () => {
    try {
      const data = await fetchJSON(`${API}/level`)
      setStats(data)
    } catch (e) {
      console.error('Stats error:', e)
    }
  }

  const loadQuestion = async () => {
    setPhase('loading')
    setResult(null)
    setSelected(null)
    setBackendError(false)
    try {
      const q = await fetchJSON(`${API}/quiz`, { method: 'POST', body: '{}' })
      setQuestion(q)
      setChoices(generateChoices(q.answer, q.num1, q.num2))
      setPhase('question')
    } catch (e) {
      console.error('Quiz error:', e)
      setBackendError(true)
      setPhase('error')
    }
  }

  const handleListen = useCallback(() => {
    if (!question) return
    speak(question.speech_text)
  }, [question, speak])

  const handleChoice = (picked) => {
    if (phase !== 'question') return

    // Anında frontend'de doğrula — Qwen bekleme yok
    const isCorrect = picked === question.answer
    setSelected(picked)
    setPhase('result')
    setResult({ correct: isCorrect, picked, feedback: null, xp_gained: null })
    setXpAnim(isCorrect)
    setTimeout(() => setXpAnim(false), 1000)

    // XP güncelleme arka planda — UI'yi bekletmiyor
    levelingUp.current = false
    fetchJSON(`${API}/check-answer`, {
      method: 'POST',
      body: JSON.stringify({
        spoken:         String(picked),
        correct_answer: question.answer,
        num1:           question.num1,
        num2:           question.num2,
      }),
    }).then(data => {
      setResult(r => ({ ...r, feedback: data.feedback, xp_gained: data.xp_gained, level: data.level, leveled_up: data.leveled_up }))
      loadStats()
      if (data.leveled_up) {
        levelingUp.current = true
        clearTimeout(nextTimer.current)
        setTimeout(() => setShowLevelUp(true), 600) // seçim animasyonu görünsün
      }
    }).catch(e => console.error('XP update error:', e))

    nextTimer.current = setTimeout(() => {
      if (!levelingUp.current) loadQuestion()
    }, 2000)
  }

  const handleNextNow = () => {
    clearTimeout(nextTimer.current)
    loadQuestion()
  }

  const handleLevelUpClose = () => {
    setShowLevelUp(false)
    loadQuestion()
  }

  // ── Error screen ──────────────────────────────────────────────────────────
  if (phase === 'error') {
    return (
      <div className="game-loading">
        <div className="error-icon">🔌</div>
        <p className="error-title">Backend erreichbar nicht!</p>
        <p className="error-desc">Flask läuft nicht auf Port 5000.</p>
        <div className="error-steps">
          <p>Terminal'de şunu çalıştır:</p>
          <code>cd backend</code>
          <code>python app.py</code>
        </div>
        <button className="btn-retry" onClick={loadQuestion}>🔄 Tekrar dene</button>
        <button className="btn-ghost" onClick={onReset} style={{ marginTop: '.5rem' }}>← Geri</button>
      </div>
    )
  }

  if (phase === 'loading' && !question) {
    return (
      <div className="game-loading">
        <div className="spinner" />
        <p>Lädt...</p>
      </div>
    )
  }

  // ── Choice button state helper ────────────────────────────────────────────
  const choiceState = (val) => {
    if (phase !== 'result' && phase !== 'checking') return 'idle'
    if (val === question.answer) return 'correct'
    if (val === selected)        return 'wrong'
    return 'dim'
  }

  const progressPct = stats?.progress_percent ?? 0

  return (
    <div className="game-screen">
      {showLevelUp && (
        <LevelUp level={result?.level ?? stats?.level} onClose={handleLevelUpClose} />
      )}

      {/* ── Top bar ── */}
      <div className="top-bar">
        <div className="stat-pill">
          <span className="stat-icon">⚡</span>
          <span className="stat-val">{stats?.streak ?? 0}</span>
          <span className="stat-label">Streak</span>
        </div>
        <div className="level-badge">Level {stats?.level ?? 1}</div>
        <div className="stat-pill">
          <span className="stat-icon">✅</span>
          <span className="stat-val">{stats?.total_correct ?? 0}</span>
          <span className="stat-label">Richtig</span>
        </div>
      </div>

      {/* ── XP bar ── */}
      <div className="xp-bar-wrap">
        <div className="xp-bar-track">
          <div className={`xp-bar-fill${xpAnim ? ' xp-pulse' : ''}`}
               style={{ width: `${progressPct}%` }} />
        </div>
        <span className="xp-label">
          {stats?.xp ?? 0} XP
          {stats?.xp_needed > 0 && (
            <> · noch {stats.xp_needed - stats.xp_progress} bis Level {(stats.level ?? 1) + 1}</>
          )}
        </span>
      </div>

      {/* ── Question card ── */}
      <div className={`question-card${
        phase === 'result' ? (result?.correct ? ' card-correct' : ' card-wrong') : ''
      }`}>
        {question && (
          <>
            {/* Question + listen button in one row */}
            <div className="question-row">
              <div className="question-display">
                {question.display} = <span className="question-mark">?</span>
              </div>
              <button
                className={`btn-listen-sm${isSpeaking ? ' btn-active' : ''}`}
                onClick={handleListen}
                disabled={phase === 'checking'}
                title="Frage vorlesen"
              >
                {isSpeaking ? '🔊' : '🔊 Dinle'}
              </button>
            </div>

            {/* ── 4 choice buttons ── */}
            <div className="choices-grid">
              {choices.map((val) => {
                const state = choiceState(val)
                return (
                  <button
                    key={val}
                    className={`choice-btn choice-${state}`}
                    onClick={() => handleChoice(val)}
                    disabled={phase !== 'question'}
                  >
                    {val}
                    {state === 'correct' && <span className="choice-icon">✓</span>}
                    {state === 'wrong'   && <span className="choice-icon">✗</span>}
                  </button>
                )
              })}
            </div>

            {/* ── Result feedback ── */}
            {phase === 'result' && result && (
              <div className={`result-box${result.correct ? ' result-correct' : ' result-wrong'}`}>
                <div className="result-icon">{result.correct ? '🎉' : '😅'}</div>
                <div className="result-feedback">{result.feedback}</div>
                {result.correct && result.xp_gained > 0 && (
                  <div className="xp-gained">+{result.xp_gained} XP</div>
                )}
                <button className="btn-next" onClick={handleNextNow}>Weiter →</button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Bottom bar ── */}
      <div className="bottom-bar">
        <button className="btn-ghost" onClick={onReset}>🔄 Neustart</button>
        <MusicPlayer />
      </div>
    </div>
  )
}
