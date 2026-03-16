# Blockchain-Based Website Defacement Detection (MERN)

## Overview
Two separate folders hold the frontend and backend implementations so the React UI and Express API can evolve independently while keeping the defacement workflow intact.

### Frontend (`frontend`)
- Built with Vite + React + Tailwind CSS.
- Hosts the Dashboard and Logs views; calls `/api/monitor`, `/api/check`, `/api/status`, and `/api/logs` on the backend.
- Run `npm install` inside `frontend`, then `npm run dev` to start the UI on port 3000.

### Backend (`backend`)
- Uses Express with `fetch`, `crypto`, and a simulated blockchain logger.
- Persists state and logs to `backend/data/storage.json` so monitoring remains lightweight.
- Run `npm install` inside `backend`, then `npm run dev` to start the API on port 4000.
- Contains an `ml/` folder with Python helpers. Install the ML requirements (`python3 -m pip install -r backend/ml/requirements.txt`), run `python3 backend/ml/train.py` to produce `backend/ml/models/model.joblib`, and the API automatically runs `backend/ml/detector.py` during `/api/check` to surface attack verdicts.

## Workflow
1. Start the backend (`backend/npm run dev`).
2. Start the frontend (`frontend/npm run dev`).
3. Visit `http://localhost:3000`, enter a URL, click “Start Monitoring,” then “Check Now” to compare hashes and log defacements.

The frontend proxies `/api` requests to `http://localhost:4000`, but you can also call endpoints in isolation for testing.
