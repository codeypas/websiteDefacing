# Dataset Layout

## Source Files
- `seed_urls.js`: Curated 1000+ candidate public-site crawl catalog used by `npm run ml:collect`.
- `bootstrap-manifest.json`: Tiny offline-safe starter manifest bundled with the repo.
- `bootstrap-clean-1.html` and `bootstrap-clean-2.html`: Local clean HTML samples for bootstrap training.

## Generated Files
- `manifest.json`: Main dataset manifest used for synthetic generation and training-row building.
- `training_rows.json`: Numeric feature rows consumed by `train.py`.
- `feedback_queue.json`: Reviewed alerts exported from `/api/feedback`.
- `collection_report.json`: Capture summary with success/failure counts for the latest crawl batch.

## Typical Flow
1. Capture real clean snapshots with `npm run ml:collect`.
2. Validate the manifest with `npm run ml:validate`.
3. Generate synthetic defacement samples with `npm run ml:generate`.
4. Convert the manifest to feature rows with `npm run ml:rows`.
5. Train the model with `npm run ml:train`.

## Collection Tips
- Use a new `COLLECTION_BATCH` value each day you recrawl the public seed catalog.
- Keep `manifest.json` under version control only if you want a reproducible dataset snapshot.
- Artifact HTML, screenshots, and snapshot bundles are written under `backend/data/artifacts/`.
