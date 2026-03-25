import json
import os
import random

from flask import Blueprint, jsonify, request
from qwen_handler import get_feedback, verify_with_qwen

api_bp = Blueprint("api", __name__)

DATA_FILE = os.path.join(os.path.dirname(__file__), "data", "scores.json")

# Level config: each level unlocks harder tables
LEVEL_CONFIG = [
    {"level": 1,  "tables": [1, 2],                    "xp_required": 0},
    {"level": 2,  "tables": [1, 2, 3],                 "xp_required": 50},
    {"level": 3,  "tables": [2, 3, 4],                 "xp_required": 120},
    {"level": 4,  "tables": [3, 4, 5],                 "xp_required": 220},
    {"level": 5,  "tables": [4, 5, 6],                 "xp_required": 350},
    {"level": 6,  "tables": [5, 6, 7],                 "xp_required": 520},
    {"level": 7,  "tables": [6, 7, 8],                 "xp_required": 720},
    {"level": 8,  "tables": [7, 8, 9],                 "xp_required": 950},
    {"level": 9,  "tables": [8, 9, 10],                "xp_required": 1200},
    {"level": 10, "tables": list(range(1, 11)),        "xp_required": 1500},
]


# ── German number conversion ─────────────────────────────────────────────────

def number_to_german(n: int) -> str:
    if n == 0:
        return "null"
    if n == 1:
        return "eins"
    if n == 100:
        return "hundert"

    ones = [
        "", "ein", "zwei", "drei", "vier", "fünf",
        "sechs", "sieben", "acht", "neun", "zehn",
        "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn",
        "sechzehn", "siebzehn", "achtzehn", "neunzehn",
    ]
    tens = [
        "", "", "zwanzig", "dreißig", "vierzig",
        "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig",
    ]

    if n < 20:
        return ones[n]

    t, o = divmod(n, 10)
    if o == 0:
        return tens[t]
    prefix = "ein" if o == 1 else ones[o]
    return f"{prefix}und{tens[t]}"


# ── Score helpers ─────────────────────────────────────────────────────────────

def _default_scores():
    return {"xp": 0, "level": 1, "streak": 0, "total_correct": 0, "total_wrong": 0}


def load_scores():
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return _default_scores()


def save_scores(data):
    os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def get_level_cfg(level: int) -> dict:
    for cfg in LEVEL_CONFIG:
        if cfg["level"] == level:
            return cfg
    return LEVEL_CONFIG[-1]


def next_level_cfg(level: int) -> dict | None:
    for cfg in LEVEL_CONFIG:
        if cfg["level"] == level + 1:
            return cfg
    return None


# ── Routes ────────────────────────────────────────────────────────────────────

@api_bp.route("/quiz", methods=["POST"])
def generate_quiz():
    scores = load_scores()
    level  = scores.get("level", 1)
    cfg    = get_level_cfg(level)

    table      = random.choice(cfg["tables"])
    multiplier = random.randint(1, 10)
    answer     = table * multiplier

    return jsonify({
        "num1":        table,
        "num2":        multiplier,
        "answer":      answer,
        "display":     f"{table} × {multiplier}",
        "speech_text": f"{number_to_german(table)} mal {number_to_german(multiplier)}",
        "answer_text": number_to_german(answer),
        "level":       level,
    })


@api_bp.route("/speak", methods=["POST"])
def speak():
    """Return the German text; actual TTS is handled by the browser."""
    data = request.get_json(silent=True) or {}
    return jsonify({"text": data.get("text", ""), "lang": "de-DE"})


@api_bp.route("/check-answer", methods=["POST"])
def check_answer():
    data           = request.get_json(silent=True) or {}
    spoken         = data.get("spoken", "")
    correct_answer = int(data.get("correct_answer", 0))
    num1           = int(data.get("num1", 0))
    num2           = int(data.get("num2", 0))

    is_correct = verify_with_qwen(spoken, correct_answer, num1, num2)
    feedback   = get_feedback(is_correct, correct_answer, num1, num2)

    scores     = load_scores()
    xp_gained  = 0
    leveled_up = False

    if is_correct:
        scores["streak"]        = scores.get("streak", 0) + 1
        scores["total_correct"] = scores.get("total_correct", 0) + 1
        streak_bonus            = min(scores["streak"] * 2, 20)
        xp_gained               = 10 + streak_bonus
        scores["xp"]            = scores.get("xp", 0) + xp_gained

        nxt = next_level_cfg(scores.get("level", 1))
        if nxt and scores["xp"] >= nxt["xp_required"]:
            scores["level"] = nxt["level"]
            leveled_up      = True
    else:
        scores["streak"]      = 0
        scores["total_wrong"] = scores.get("total_wrong", 0) + 1

    save_scores(scores)

    return jsonify({
        "correct":    is_correct,
        "feedback":   feedback,
        "xp_gained":  xp_gained,
        "total_xp":   scores["xp"],
        "level":      scores["level"],
        "streak":     scores["streak"],
        "leveled_up": leveled_up,
    })


@api_bp.route("/level", methods=["GET"])
def get_level():
    scores = load_scores()
    level  = scores.get("level", 1)
    cfg    = get_level_cfg(level)
    nxt    = next_level_cfg(level)

    xp_for_next  = nxt["xp_required"] if nxt else scores["xp"] + 1
    xp_progress  = max(0, scores["xp"] - cfg["xp_required"])
    xp_needed    = max(1, xp_for_next - cfg["xp_required"])

    return jsonify({
        "level":            level,
        "xp":               scores.get("xp", 0),
        "streak":           scores.get("streak", 0),
        "total_correct":    scores.get("total_correct", 0),
        "total_wrong":      scores.get("total_wrong", 0),
        "xp_progress":      xp_progress,
        "xp_needed":        xp_needed,
        "progress_percent": min(100, int(xp_progress / xp_needed * 100)),
        "max_level":        len(LEVEL_CONFIG),
    })


@api_bp.route("/reset", methods=["POST"])
def reset_game():
    scores = _default_scores()
    save_scores(scores)
    return jsonify({"status": "reset", "scores": scores})
