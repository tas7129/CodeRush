#!/usr/bin/env bash
# One-time setup: Python env, database, knowledge bases, coverage, sample data, frontend packages.
set -euo pipefail
cd "$(dirname "$0")/.."
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py load_knowledge
python manage.py build_coverage
python manage.py seed_sample --reset
cd ../frontend
npm install
echo "Setup done. Start both servers with ./scripts/dev.sh"
