import argparse
import base64
import json
from pathlib import Path

from joblib import load


MODEL_PATH = Path(__file__).parent / "models" / "model.joblib"
SCHEMA_PATH = Path(__file__).parent / "feature_schema.json"


def empty_result():
    return {
        "attackFamily": "clean",
        "available": False,
        "confidence": 0.0,
        "modelVersion": None,
        "thresholds": {
            "defaced": 0.72,
            "suspicious": 0.42,
        },
        "verdict": "safe",
        "verdictProbabilities": {
            "defaced": 0.0,
            "safe": 1.0,
            "suspicious": 0.0,
        },
    }


def parse_features(raw_json: str):
    payload = json.loads(raw_json)
    if not isinstance(payload, dict):
        raise ValueError("Feature payload must be a JSON object")
    return payload


def build_vector(features: dict, schema: list[str]):
    return [float(features.get(name, 0.0)) for name in schema]


def load_runtime_schema():
    return json.loads(SCHEMA_PATH.read_text())


def predict(features: dict):
    if not MODEL_PATH.exists():
        return empty_result()

    bundle = load(MODEL_PATH)
    schema = bundle["feature_schema"]
    runtime_schema = load_runtime_schema()
    if schema != runtime_schema:
        raise ValueError("Model feature schema does not match backend/ml/feature_schema.json")
    vector = build_vector(features, schema)

    verdict_model = bundle["verdict_model"]
    attack_model = bundle["attack_model"]
    verdict_labels = bundle["verdict_labels"]
    attack_labels = bundle["attack_labels"]

    verdict_probabilities_raw = verdict_model.predict_proba([vector])[0]
    verdict_probabilities = {
        label: float(verdict_probabilities_raw[index])
        for index, label in enumerate(verdict_labels)
    }
    attack_probabilities_raw = attack_model.predict_proba([vector])[0]
    attack_probabilities = {
        label: float(attack_probabilities_raw[index])
        for index, label in enumerate(attack_labels)
    }

    verdict = max(verdict_probabilities, key=verdict_probabilities.get)
    attack_family = max(attack_probabilities, key=attack_probabilities.get)

    return {
        "attackFamily": attack_family,
        "attackProbabilities": attack_probabilities,
        "available": True,
        "confidence": float(max(verdict_probabilities.values())),
        "modelVersion": bundle.get("version"),
        "thresholds": bundle.get("thresholds", empty_result()["thresholds"]),
        "verdict": verdict,
        "verdictProbabilities": verdict_probabilities,
    }


def main():
    parser = argparse.ArgumentParser(description="Run defacement model on a feature payload.")
    parser.add_argument("--features-json", help="JSON object with numeric features")
    parser.add_argument("--features-base64", help="Base64-encoded JSON feature payload")
    args = parser.parse_args()

    raw_json = args.features_json
    if args.features_base64:
        raw_json = base64.b64decode(args.features_base64).decode("utf-8")
    if not raw_json:
        raise ValueError("Feature payload is required")

    features = parse_features(raw_json)
    print(json.dumps(predict(features)))


if __name__ == "__main__":
    main()
