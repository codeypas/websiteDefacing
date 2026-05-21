import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

from joblib import dump
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import LabelEncoder


MODULE_DIR = Path(__file__).parent
DEFAULT_ROWS_PATH = MODULE_DIR / "data" / "training_rows.json"
MODEL_PATH = MODULE_DIR / "models" / "model.joblib"
METRICS_PATH = MODULE_DIR / "models" / "metrics.json"
SCHEMA_PATH = MODULE_DIR / "feature_schema.json"


def load_feature_schema():
    return json.loads(SCHEMA_PATH.read_text())


def load_rows(path: Path):
    rows = json.loads(path.read_text())
    if not isinstance(rows, list) or len(rows) < 6:
        raise ValueError("Training rows must be a JSON array with at least 6 records")
    return rows


def build_matrix(rows, feature_schema):
    features = []
    verdicts = []
    families = []
    groups = []
    categories = []

    for row in rows:
        feature_vector = row.get("features", {})
        features.append([float(feature_vector.get(name, 0.0)) for name in feature_schema])
        verdicts.append(row["label"])
        families.append(row.get("attackFamily", "clean"))
        groups.append(row.get("group") or row.get("url") or row.get("sampleId"))
        categories.append(row.get("category", "uncategorized"))

    return features, verdicts, families, groups, categories


def count_values(values):
    counts = {}
    for value in values:
        counts[value] = counts.get(value, 0) + 1
    return counts


def split_indices(groups):
    if len(set(groups)) <= 1:
        indices = list(range(len(groups)))
        midpoint = max(1, int(len(indices) * 0.8))
        return indices[:midpoint], indices[midpoint:]

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_indices, test_indices = next(splitter.split(groups, groups, groups))
    return train_indices.tolist(), test_indices.tolist()


def subset(values, indices):
    return [values[index] for index in indices]


def fit_model(train_x, train_y):
    model = HistGradientBoostingClassifier(
        learning_rate=0.08,
        max_depth=6,
        max_iter=250,
        min_samples_leaf=2,
        random_state=42
    )
    model.fit(train_x, train_y)
    return model


def evaluate_model(model, test_x, test_y, labels):
    if not test_x:
        return {
            "classificationReport": {},
            "confusionMatrix": [],
            "note": "No held-out split was available; metrics were skipped."
        }

    predictions = model.predict(test_x)
    return {
        "classificationReport": classification_report(
            test_y,
            predictions,
            labels=list(range(len(labels))),
            output_dict=True,
            target_names=labels,
            zero_division=0
        ),
        "confusionMatrix": confusion_matrix(
            test_y,
            predictions,
            labels=list(range(len(labels)))
        ).tolist()
    }


def train_model(rows_path: Path):
    rows = load_rows(rows_path)
    feature_schema = load_feature_schema()
    features, verdicts, families, groups, categories = build_matrix(rows, feature_schema)
    train_indices, test_indices = split_indices(groups)

    verdict_encoder = LabelEncoder()
    attack_encoder = LabelEncoder()
    encoded_verdicts = verdict_encoder.fit_transform(verdicts)
    encoded_families = attack_encoder.fit_transform(families)

    train_x = subset(features, train_indices)
    test_x = subset(features, test_indices)
    train_verdicts = subset(encoded_verdicts.tolist(), train_indices)
    test_verdicts = subset(encoded_verdicts.tolist(), test_indices)
    train_families = subset(encoded_families.tolist(), train_indices)
    test_families = subset(encoded_families.tolist(), test_indices)

    if len(set(train_verdicts)) < 2:
        raise ValueError("Need at least two verdict classes in the training split")

    verdict_model = fit_model(train_x, train_verdicts)
    attack_model = fit_model(train_x, train_families)

    version = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
    metrics = {
        "attackFamily": evaluate_model(attack_model, test_x, test_families, attack_encoder.classes_.tolist()),
        "categoryCounts": count_values(categories),
        "featureSchema": feature_schema,
        "groupCount": len(set(groups)),
        "labelCounts": count_values(verdicts),
        "rows": len(rows),
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "trainRows": len(train_x),
        "trainSites": len(set(subset(groups, train_indices))),
        "familyCounts": count_values(families),
        "testRows": len(test_x),
        "testSites": len(set(subset(groups, test_indices))),
        "verdict": evaluate_model(verdict_model, test_x, test_verdicts, verdict_encoder.classes_.tolist()),
        "version": version
    }

    MODEL_PATH.parent.mkdir(exist_ok=True)
    bundle = {
        "attack_labels": attack_encoder.classes_.tolist(),
        "attack_model": attack_model,
        "feature_schema": feature_schema,
        "thresholds": {
            "defaced": 0.72,
            "suspicious": 0.42
        },
        "verdict_labels": verdict_encoder.classes_.tolist(),
        "verdict_model": verdict_model,
        "version": version
    }
    dump(bundle, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    print(f"Saved model to {MODEL_PATH}")
    print(f"Saved metrics to {METRICS_PATH}")


def main():
    parser = argparse.ArgumentParser(description="Train the hybrid defacement detector.")
    parser.add_argument("--rows", default=str(DEFAULT_ROWS_PATH), help="Path to JSON training rows")
    args = parser.parse_args()
    train_model(Path(args.rows))


if __name__ == "__main__":
    main()
