import { useEffect, useState } from 'react'

const STARS = ['⭐', '🌟', '✨', '💫', '🌠']

function FloatingStar({ emoji, style }) {
  return (
    <span className="floating-star" style={style}>
      {emoji}
    </span>
  )
}

export default function LevelUp({ level, onClose }) {
  const [stars, setStars] = useState([])

  useEffect(() => {
    // Generate random floating stars
    const s = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      emoji: STARS[Math.floor(Math.random() * STARS.length)],
      style: {
        left:             `${Math.random() * 90 + 5}%`,
        top:              `${Math.random() * 80 + 5}%`,
        fontSize:         `${Math.random() * 1.5 + 1}rem`,
        animationDelay:   `${Math.random() * 0.8}s`,
        animationDuration:`${Math.random() * 1 + 1.5}s`,
      }
    }))
    setStars(s)

    // Auto-close after 4 seconds
    const timer = setTimeout(onClose, 4000)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <div className="levelup-overlay" onClick={onClose}>
      {stars.map(s => (
        <FloatingStar key={s.id} emoji={s.emoji} style={s.style} />
      ))}

      <div className="levelup-card" onClick={e => e.stopPropagation()}>
        <div className="levelup-emoji">🏆</div>
        <h1 className="levelup-title">Level Up!</h1>
        <div className="levelup-level">Level {level}</div>
        <p className="levelup-text">Fantastisch! Du bist jetzt auf Level {level}!</p>
        <p className="levelup-sub">Neue Aufgaben warten auf dich!</p>
        <button className="levelup-btn" onClick={onClose}>
          Weiter spielen! 🚀
        </button>
      </div>
    </div>
  )
}
