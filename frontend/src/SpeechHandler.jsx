import { useState, useCallback, useRef, useEffect } from 'react'

/**
 * Custom hook: Text-to-Speech + Speech-to-Text via Web Speech API
 */
export function useSpeech() {
  const [isSpeaking, setIsSpeaking]   = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript]   = useState('')
  const recognitionRef                = useRef(null)
  const voicesRef                     = useRef([])

  // Load voices (they load async in some browsers)
  useEffect(() => {
    const loadVoices = () => {
      voicesRef.current = window.speechSynthesis?.getVoices() ?? []
    }
    loadVoices()
    window.speechSynthesis?.addEventListener('voiceschanged', loadVoices)
    return () => window.speechSynthesis?.removeEventListener('voiceschanged', loadVoices)
  }, [])

  const speak = useCallback((text, lang = 'de-DE') => {
    if (!window.speechSynthesis) return false
    window.speechSynthesis.cancel()

    const utterance  = new SpeechSynthesisUtterance(text)
    utterance.lang   = lang
    utterance.rate   = 0.85
    utterance.pitch  = 1.1
    utterance.volume = 1

    const germanVoice = voicesRef.current.find(v =>
      v.lang.startsWith('de') || v.lang === lang
    )
    if (germanVoice) utterance.voice = germanVoice

    utterance.onstart = () => setIsSpeaking(true)
    utterance.onend   = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)

    window.speechSynthesis.speak(utterance)
    return true
  }, [])

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel()
    setIsSpeaking(false)
  }, [])

  const startListening = useCallback((onResult, onError) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      onError?.('not_supported')
      return
    }

    // Stop any existing session
    recognitionRef.current?.abort()

    const recognition          = new SR()
    recognitionRef.current     = recognition
    recognition.lang           = 'de-DE'
    recognition.continuous     = false
    recognition.interimResults = false
    recognition.maxAlternatives = 5

    recognition.onstart = () => {
      setIsListening(true)
      setTranscript('')
    }

    recognition.onresult = (event) => {
      // Pick highest confidence alternative
      let best = '', bestConf = -1
      for (let i = 0; i < event.results[0].length; i++) {
        const alt = event.results[0][i]
        if (alt.confidence > bestConf) {
          best     = alt.transcript
          bestConf = alt.confidence
        }
      }
      setTranscript(best)
      setIsListening(false)
      onResult?.(best)
    }

    recognition.onerror = (event) => {
      setIsListening(false)
      onError?.(event.error)
    }

    recognition.onend = () => setIsListening(false)

    recognition.start()
  }, [])

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop()
    setIsListening(false)
  }, [])

  const isSupported = {
    tts: typeof window !== 'undefined' && 'speechSynthesis' in window,
    stt: typeof window !== 'undefined' &&
         ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window),
  }

  return {
    speak, stopSpeaking,
    startListening, stopListening,
    isSpeaking, isListening,
    transcript,
    isSupported,
  }
}
