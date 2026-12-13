# SarkariSaathi Backend

AI-powered scheme eligibility matching engine.

## Setup
1. `python -m venv venv`
2. `source venv/bin/activate` or `venv\Scripts\activate` on Windows
3. `pip install -r requirements.txt`
4. Copy `.env.example` to `.env` and add your Gemini API key. Groq is optional: it is used automatically when Gemini's quota or rate limit is hit.
5. Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins when deploying. Wildcard origins are rejected.

## What the models write

Gemini answers first; Groq answers when Gemini is rate-limited, out of quota or
unreachable. Two sentences may come from a model: the opening summary of a match
set, and the answer to a follow-up question none of the coded intents covers.
Both are checked before they are shown — the text must be in the citizen's
language, stay within a length bound, and repeat only numbers that appear in the
match set. If a check fails, or both providers fail, the answer built in code in
`src/agent/summary.py` and `src/agent/replies.py` is used instead.

## Data Pipeline
Fetch schemes from MyScheme.gov.in:
`python -m src.data_pipeline.myscheme_scraper`
The refresh rejects empty or malformed feeds and atomically replaces the bundled data only after validation.

## Run
`python src/main.py`
Server starts on http://localhost:8000

## API
POST `/chat` with JSON profile.
