#!/usr/bin/env bash
# Starts the CurriculumLens Round 1 prototype: FastAPI on :8000, React on :5173.
set -e
cd "$(dirname "$0")"
python3 -m venv backend/.venv
backend/.venv/bin/pip install -q -r backend/requirements.txt
(cd backend && .venv/bin/uvicorn app.main:app --port 8000) &
API=$!
trap "kill $API" EXIT
cd frontend
npm install --no-audit --no-fund
npm run dev -- --open
