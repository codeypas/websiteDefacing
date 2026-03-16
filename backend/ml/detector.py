import argparse
import base64
import json
import sys
from pathlib import Path

from joblib import load

MODULE_DIR = Path(__file__).parent
sys.path.append(str(MODULE_DIR))

from feature_builder import build_features


def evaluate(html: str, threshold: float = 0.5):
    model_path = Path(__file__).parent / "models" / "model.joblib"
    if not model_path.exists():
        return {"isMalicious": False, "attackType": None, "confidence": 0.0}
    pipeline = load(model_path)
    features = list(build_features(html).values())
    proba = pipeline.predict_proba([features])[0][1]
    return {
        "isMalicious": bool(proba >= threshold),
        "attackType": "ml-suspicious",
        "confidence": float(proba)
    }


def main():
  parser = argparse.ArgumentParser(description="Run ML detector on HTML content.")
  parser.add_argument("--html", help="HTML payload to evaluate")
  parser.add_argument("--html-base64", help="Base64-encoded HTML payload")
  parser.add_argument("--threshold", type=float, default=0.5)
  args = parser.parse_args()
  raw_html = args.html
  if args.html_base64:
    raw_html = base64.b64decode(args.html_base64).decode("utf-8")
  if not raw_html:
    raise ValueError("HTML content is required")
  result = evaluate(raw_html, args.threshold)
  print(json.dumps(result))


if __name__ == "__main__":
    main()
