# ML Attack Detection Pipeline

## Step 1: Data Collection
- Save example HTML snapshots under `backend/ml/data/` with labels such as `clean`, `xss`, `sql-injection`, etc.
- Use `backend/ml/data/sample.json` as the bootstrap schema.

## Step 2: Feature Extraction
- The `features.js` module exports `buildFeatures(html)` that returns counts of script tags, inline handlers, suspicious keywords, and a crude entropy score.
- Use these features to train a classification model offline (Python + scikit-learn or TensorFlow recommended).

## Step 3: Training
- Install the Python requirements from `backend/ml/requirements.txt` (`pip install -r backend/ml/requirements.txt`).
- Run `python backend/ml/train.py` to featurize `backend/ml/data/sample.json`, train a logistic regression, and serialize it to `backend/ml/models/model.joblib`.
- Retraining can be triggered manually whenever new labeled logs arrive; just regenerate the JSON dataset and rerun the script.

## Step 4: Inference Integration
- The Python script `backend/ml/detector.py` loads `models/model.joblib` and can evaluate HTML via `python backend/ml/detector.py --html "<html>"` or by base64 string with `--html-base64`.
- The Node helper `backend/ml/detector.js` calls that script (using `python3` by default; override with `PYTHON_PATH` if needed) and returns `{ isMalicious, attackType, confidence }`.
- The `/api/check` route consumes `evaluateContent`, tags logs when ML flags an attack, and the frontend shows ML verdicts along with hash/transaction details.

## Testing
1. Populate `backend/ml/data/sample.json` with labeled samples.
2. Run your training script to produce `backend/ml/models/latest-model.*`.
3. Start the backend and issue `/api/check` requests with test URLs—verify the response includes ML verdicts and the logs show attack metadata.
4. Later, retrain with new labels and swap the serialized model file, ensuring the detector reloads the updated weights.
