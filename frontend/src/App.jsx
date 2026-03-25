import { useState } from 'react'
import GameScreen from './GameScreen'

async function resetGame() {
  await fetch('/api/reset', { method: 'POST' })
}

function WelcomeScreen({ onStart }) {
  return (
    <div className="welcome-screen">
      <div className="welcome-card">
        <div className="welcome-emoji">🎮</div>
        <h1 className="welcome-title">Mathe-Spiel</h1>
        <p className="welcome-sub">Deutsches Einmaleins</p>

        <div className="welcome-features">
          <div className="feature">
            <span>🔊</span>
            <span>Frage auf Deutsch hören</span>
          </div>
          <div className="feature">
            <span>🎤</span>
            <span>Antwort laut sagen</span>
          </div>
          <div className="feature">
            <span>⭐</span>
            <span>XP verdienen & Level aufsteigen</span>
          </div>
        </div>

        <button className="btn-start" onClick={onStart}>
          Spielen! 🚀
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const [screen, setScreen] = useState('welcome') // welcome | game

  const handleStart = () => setScreen('game')

  const handleReset = async () => {
    await resetGame()
    setScreen('welcome')
  }

  if (screen === 'welcome') {
    return <WelcomeScreen onStart={handleStart} />
  }

  return <GameScreen onReset={handleReset} />
}
