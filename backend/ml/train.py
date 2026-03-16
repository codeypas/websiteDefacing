import json
from pathlib import Path

from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from .feature_builder import build_features


def load_dataset(path: Path):
    payload = json.loads(path.read_text())
    features = []
    labels = []
    for record in payload:
        features.append(list(build_features(record["html"]).values()))
        labels.append(1 if record.get("label") != "clean" else 0)
    return features, labels


def train_model():
    data_path = Path(__file__).parent / "data" / "sample.json"
    features, labels = load_dataset(data_path)
    pipeline = Pipeline([
        ("scale", StandardScaler()),
        ("clf", LogisticRegression(max_iter=500))
    ])
    pipeline.fit(features, labels)
    model_path = Path(__file__).parent / "models" / "model.joblib"
    model_path.parent.mkdir(exist_ok=True)
    from joblib import dump

    dump(pipeline, model_path)
    print(f"Saved model to {model_path}")


if __name__ == "__main__":
    train_model()
