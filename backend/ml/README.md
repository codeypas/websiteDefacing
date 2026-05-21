# Hybrid Defacement ML Pipeline

## What This Folder Does
- Captures baseline and runtime webpage artifacts: HTML, normalized text, DOM stats, screenshots, and snapshot metadata.
- Builds hybrid comparison features from baseline vs current snapshots.
- Trains a local tabular classifier for `safe`, `suspicious`, and `defaced` verdicts plus an `attack_family`.
- Exports user feedback so false positives and confirmed attacks can be recycled into retraining.

## Core Files
- `feature_schema.json`: Shared numeric feature contract for training and inference.
- `runtime/`: Snapshot capture, screenshot rendering, feature extraction, signal scoring, and synthetic mutations.
- `collect_snapshots.js`: Crawl public clean pages and append them to the dataset manifest.
- `generate_synthetic_dataset.js`: Create synthetic defacement variants from clean baselines.
- `build_training_rows.js`: Convert a manifest into hybrid feature rows.
- `train.py`: Train the `HistGradientBoostingClassifier` bundle and save `models/model.joblib`.
- `detector.py`: Score a single feature vector using the saved model bundle.

## Default Dataset Workflow
1. Start with `backend/ml/data/manifest.json`.
2. The default clean crawl catalog now lives in `backend/ml/data/seed_urls.js` and includes 1000+ categorized public-site candidate URLs built from curated root domains plus public section paths.
3. Run `npm run ml:collect` from `backend/` to capture fresh clean baselines.
4. Run `npm run ml:validate` to catch duplicate sample IDs, missing artifact files, and broken baseline links.
5. Run `npm run ml:generate` to add synthetic benign and attack variants.
6. Run `npm run ml:rows` to build `backend/ml/data/training_rows.json`.
7. Run `npm run ml:train` to produce `backend/ml/models/model.joblib` and `backend/ml/models/metrics.json`.

## Real Dataset Notes
- `seed_urls.js` is a curated public-site seed catalog across docs, universities, government, news, commerce, healthcare, nonprofits, and company homepages.
- The catalog now expands each root domain into multiple public section URLs so a full crawl can exceed 1000 candidates.
- `collect_snapshots.js` stores category metadata in the manifest so you can inspect class coverage later.
- `collect_snapshots.js` writes progress incrementally, retries failed captures, and exports `backend/ml/data/collection_report.json`.
- The collector uses a `collectionBatch` stamp, so you can recrawl the same catalog on different days without mixing runs.
- By default it skips duplicate captures for the same `url + category + batch`.
- Set `COLLECTION_BATCH=2026-03-30 npm run ml:collect` to control the batch name explicitly.
- Set `ALLOW_DUPLICATE_SNAPSHOTS=1 npm run ml:collect` only if you intentionally want duplicate captures in the same batch.
- Set `MAX_PER_CATEGORY=5 npm run ml:collect` for a smaller smoke-test crawl before attempting the full catalog.
- Set `COLLECT_TIMEOUT_MS=20000` or `COLLECT_RETRY_COUNT=2` if you want a faster but stricter collection run.

## Bootstrap Without Network Crawling
The repo includes a tiny local bootstrap dataset in `backend/ml/data/bootstrap-manifest.json` and two clean HTML pages. You can duplicate it to another manifest, run synthetic generation, then build rows and train a first model entirely offline.

## Runtime Behavior
- `/api/monitor` stores a baseline snapshot bundle.
- `/api/check` captures a new snapshot, computes hybrid features, evaluates the model, blends it with heuristic scoring, and returns:
  - `verdict`
  - `confidence`
  - `attackFamily`
  - `modelVersion`
  - `signals`
  - `topSignals`
- `/api/feedback` appends reviewed alerts to `backend/ml/data/feedback_queue.json`.

## Notes
- Screenshot capture uses `playwright-core` and a locally installed Chromium-based browser such as Chrome or Edge.
- If screenshot capture fails, the detector still runs with HTML/DOM features and marks the visual signal as missing.
- For higher quality training data, expand `seed_urls.json`, recapture pages across multiple days, then retrain.
