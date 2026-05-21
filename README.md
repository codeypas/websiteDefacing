# Hybrid Website Defacement Detector

This repo is a MERN-based local MVP for website defacement detection. It combines baseline hashing, DOM/HTML comparison, screenshot-based change signals, heuristic scoring, and a lightweight ML classifier to label checks as `safe`, `suspicious`, or `defaced`.

## Project Layout
- `frontend/`: Vite + React dashboard for baseline capture, live checks, logs, verdicts, and analyst feedback.
- `backend/`: Express API, storage, blockchain-style audit logging, artifact capture, and ML inference.
- `backend/ml/`: Hybrid training and inference pipeline, dataset scripts, feature schema, and synthetic defacement generator.

## Backend API
- `POST /api/monitor`: Capture and store the baseline artifact bundle for a URL.
- `POST /api/check`: Capture a fresh snapshot, compare it to the baseline, and return the hybrid verdict payload.
- `GET /api/status`: Return the latest baseline, verdict, and signal summary.
- `GET /api/logs`: Return historical checks with model/signal metadata.
- `POST /api/feedback`: Mark an alert as `false-positive` or `confirmed` for retraining.

## Local Setup
1. Install frontend dependencies:
   `cd frontend && npm install`
2. Install backend dependencies:
   `cd ../backend && npm install`
3. Install Python ML dependencies:
   `python3 -m pip install -r ml/requirements.txt`

## Train the Model
From `backend/`:

1. Optional: collect additional clean public snapshots
   `npm run ml:collect`
2. Generate synthetic defacement samples
   `npm run ml:generate`
3. Build feature rows
   `npm run ml:rows`
4. Train the classifier
   `npm run ml:train`

The trained model is written to `backend/ml/models/model.joblib`.

## Run the App
1. Start the backend:
   `cd backend && npm run dev`
2. Start the frontend:
   `cd ../frontend && npm run dev`
3. Open the Vite URL shown in the terminal.
4. Capture a baseline for a public page.
5. Run checks and inspect:
   - verdict
   - confidence
   - attack family
   - top signals
   - log details and feedback actions

## Test Checklist
1. Run `npm --prefix frontend run build`.
2. Run `node --check backend/server.js`.
3. Run `node --check backend/ml/collect_snapshots.js`.
4. Run `node --check backend/ml/generate_synthetic_dataset.js`.
5. Run `node --check backend/ml/build_training_rows.js`.
6. Run a no-bytecode Python syntax check:
   `python3 - <<'PY'`
   `import ast`
   `from pathlib import Path`
   `for file_path in ['backend/ml/train.py', 'backend/ml/detector.py']:`
   `    ast.parse(Path(file_path).read_text(), filename=file_path)`
   `print('python syntax ok')`
   `PY`
7. Train a bootstrap model:
   - copy `backend/ml/data/bootstrap-manifest.json` to a working manifest
   - run synthetic generation
   - run row building
   - run `python3 backend/ml/train.py --rows <rows-file>`

## Current Notes
- The sandbox here blocked binding to port `4000`, so backend HTTP routes were validated by module-level checks and offline pipeline execution instead of a live server boot.
- Screenshot capture needs a local Chrome/Edge executable; the runtime already searches common macOS browser paths.
