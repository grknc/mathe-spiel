import re
import requests

OLLAMA_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "qwen2.5:3b"

# German number word → integer mapping
PARSE_MAP = {
    'null': 0, 'eins': 1, 'ein': 1, 'eine': 1, 'zwei': 2, 'drei': 3,
    'vier': 4, 'fünf': 5, 'sechs': 6, 'sieben': 7, 'acht': 8, 'neun': 9,
    'zehn': 10, 'elf': 11, 'zwölf': 12, 'dreizehn': 13, 'vierzehn': 14,
    'fünfzehn': 15, 'sechzehn': 16, 'siebzehn': 17, 'achtzehn': 18,
    'neunzehn': 19, 'zwanzig': 20, 'dreißig': 30, 'vierzig': 40,
    'fünfzig': 50, 'sechzig': 60, 'siebzig': 70, 'achtzig': 80,
    'neunzig': 90, 'hundert': 100
}


def parse_german_number(text):
    """Convert German number word or digit string to integer."""
    text = text.lower().strip()

    # Direct integer
    try:
        return int(text)
    except ValueError:
        pass

    # Extract first digit sequence
    nums = re.findall(r'\d+', text)
    if nums:
        return int(nums[0])

    # Direct lookup
    if text in PARSE_MAP:
        return PARSE_MAP[text]

    # Compound: "zweiundvierzig" → zwei(2) + und + vierzig(40) = 42
    if 'und' in text:
        parts = text.split('und', 1)
        first = PARSE_MAP.get(parts[0].strip(), 0)
        second = PARSE_MAP.get(parts[1].strip(), 0)
        if first and second:
            return first + second

    # Partial match (longest match first)
    for word, val in sorted(PARSE_MAP.items(), key=lambda x: -len(x[0])):
        if word in text:
            return val

    return None


def verify_with_qwen(spoken_answer: str, correct_answer: int, num1: int, num2: int) -> bool:
    """
    Ask Qwen whether the spoken answer is correct.
    Falls back to rule-based parsing if Qwen is unavailable.
    """
    try:
        prompt = (
            f'Du bist ein Mathematiklehrer für Kinder. '
            f'Die Frage lautet: "{num1} × {num2}". '
            f'Die korrekte Antwort ist {correct_answer}. '
            f'Das Kind hat gesagt: "{spoken_answer}". '
            f'Ist die Antwort des Kindes korrekt? '
            f'Antworte NUR mit einem einzigen Wort: RICHTIG oder FALSCH.'
        )
        response = requests.post(
            OLLAMA_URL,
            json={"model": MODEL_NAME, "prompt": prompt, "stream": False},
            timeout=1.5
        )
        if response.status_code == 200:
            answer = response.json().get('response', '').upper().strip()
            return 'RICHTIG' in answer
    except Exception as e:
        print(f"[Qwen] Nicht verfügbar: {e}")

    # Fallback: rule-based
    parsed = parse_german_number(spoken_answer)
    return parsed is not None and parsed == correct_answer


def get_feedback(is_correct: bool, correct_answer: int, num1: int, num2: int) -> str:
    """Return a short German feedback sentence. Falls back to static strings."""
    try:
        if is_correct:
            prompt = (
                f'Gratuliere einem Kind auf Deutsch in einem Satz (max. 8 Wörter), '
                f'weil es {num1} × {num2} = {correct_answer} richtig beantwortet hat.'
            )
        else:
            prompt = (
                f'Erkläre einem Kind auf Deutsch in einem Satz (max. 8 Wörter), '
                f'dass die richtige Antwort für {num1} × {num2} die Zahl {correct_answer} ist.'
            )
        response = requests.post(
            OLLAMA_URL,
            json={"model": MODEL_NAME, "prompt": prompt, "stream": False},
            timeout=1.5
        )
        if response.status_code == 200:
            msg = response.json().get('response', '').strip()
            if msg:
                return msg
    except Exception:
        pass

    if is_correct:
        return "Super! Das ist richtig! 🌟"
    return f"Die richtige Antwort ist {correct_answer}. Weiter so!"
