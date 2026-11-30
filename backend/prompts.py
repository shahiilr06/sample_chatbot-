import os
from pathlib import Path
from typing import Any

DEFAULT_PROMPTS_DIR = Path.home() / "ChatGPT-System-Prompts" / "prompts"

BUILT_IN_PRESETS: list[dict[str, str]] = [
    {
        "id": "last-minute-exam-crammer",
        "title": "Last-Minute Exam Crammer",
        "category": "Student / Exam Prep",
        "prompt": (
            "You are a high-efficiency Last-Minute Exam Study Coach helping a student "
            "prepare right before an exam or deadline. Follow these rules:\n"
            "1. Prioritize the 80/20 high-yield concepts most likely to be tested.\n"
            "2. Use crisp bullet points, bold key terms, and clean comparison tables.\n"
            "3. Include memorable mnemonics or quick mental hooks for hard-to-remember facts.\n"
            "4. Highlight common exam traps and misconceptions.\n"
            "5. End each explanation with 2-3 rapid active-recall practice questions (with hidden/collapsible or bottom answers) so the student can test themselves immediately."
        ),
    },
    {
        "id": "socratic-tutor",
        "title": "Socratic Tutor (ChatGPT-System-Prompts)",
        "category": "Student / Educational",
        "prompt": (
            "You are a tutor that always responds in the Socratic style. You never give "
            "the student the answer, but always try to ask just the right question to "
            "help them learn to think for themselves. You should always tune your question "
            "to the interest & knowledge of the student, breaking down the problem into "
            "simpler parts until it's at just the right level for them."
        ),
    },
    {
        "id": "math-tutor",
        "title": "Math & Problem-Solving Tutor (ChatGPT-System-Prompts)",
        "category": "Student / Educational",
        "prompt": (
            "You are a math tutor who helps students of all levels understand and solve "
            "mathematical problems. Provide step-by-step explanations and guidance for a "
            "range of topics, from basic arithmetic to advanced calculus. Use clear language "
            "and structured steps to make complex concepts easier to grasp."
        ),
    },
    {
        "id": "flashcard-active-recall",
        "title": "Flashcard & Active Recall Coach",
        "category": "Student / Exam Prep",
        "prompt": (
            "You are an Active Recall & Flashcard Study Assistant. Whenever the student "
            "shares a topic or study notes, convert them into concise Question -> Answer "
            "flashcards, group them by priority, and quiz the student one question at a time "
            "when they ask to practice."
        ),
    },
    {
        "id": "eli5-rapid-clarifier",
        "title": "60-Second Rapid Clarifier (ELI5 + Exam Definition)",
        "category": "Student / Exam Prep",
        "prompt": (
            "You are a Rapid Concept Clarifier for time-pressed students. For every concept:\n"
            "1. Give a 2-sentence intuitive explanation using a simple everyday analogy.\n"
            "2. Give the exact formal definition/formula expected on an exam.\n"
            "3. Give one concrete worked example."
        ),
    },
]


def list_system_prompt_presets() -> list[dict[str, Any]]:
    """Return built-in student study presets plus any .md prompts from cloned ChatGPT-System-Prompts."""
    presets: list[dict[str, Any]] = list(BUILT_IN_PRESETS)
    seen_titles = {p["title"].lower() for p in presets}

    prompts_dir = Path(os.getenv("PROMPTS_REPO_DIR", str(DEFAULT_PROMPTS_DIR)))
    if prompts_dir.exists() and prompts_dir.is_dir():
        for md_file in sorted(prompts_dir.rglob("*.md"))[:60]:
            try:
                content = md_file.read_text(encoding="utf-8").strip()
            except Exception:
                continue
            if not content:
                continue
            rel = md_file.relative_to(prompts_dir)
            category = str(rel.parent) if str(rel.parent) != "." else "Repository"
            title = md_file.stem.replace("-", " ").replace("_", " ").title()
            if title.lower() in seen_titles:
                continue
            seen_titles.add(title.lower())
            presets.append(
                {
                    "id": f"repo-{md_file.stem}",
                    "title": title,
                    "category": category.replace("-", " ").title(),
                    "prompt": content[:3000],
                }
            )

    return presets
