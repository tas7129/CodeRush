#!/usr/bin/env bash
# Starts Django (:8000) and Vite (:5173). Ctrl+C stops both.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd backend && source .venv/bin/activate && python manage.py runserver 127.0.0.1:8000) &
DJANGO=$!
trap 'kill $DJANGO 2>/dev/null' EXIT
cd frontend && npm run dev
