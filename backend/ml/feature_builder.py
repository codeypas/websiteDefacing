import json
import math
import re


def build_features(html: str) -> dict:
    keywords = [
        "javascript:",
        "onerror",
        "<script",
        "alert(",
        "document.cookie",
        "select ",
        "union ",
        "insert ",
        "drop ",
        "iframe",
    ]
    counts = {"keyword_score": 0}
    for keyword in keywords:
        counts["keyword_score"] += len(re.findall(re.escape(keyword), html, re.IGNORECASE))
    counts["script_tags"] = len(re.findall(r"<script", html, re.IGNORECASE))
    counts["inline_handlers"] = len(re.findall(r"on(?:error|load|click|submit|change)", html, re.IGNORECASE))
    text = re.sub(r"<[^>]*>", "", html)
    words = [w for w in re.split(r"\s+", text) if w]
    counts["word_count"] = len(words)
    entropy = {}
    for char in text:
        entropy[char] = entropy.get(char, 0) + 1
    counts["entropy_score"] = sum(v * math.log2(v) for v in entropy.values() if v > 0)
    return counts


def load_dataset(path):
    payload = json.loads(path.read_text())
    features = []
    labels = []
    for record in payload:
        features.append(list(build_features(record["html"]).values()))
        labels.append(1 if record.get("label") != "clean" else 0)
    return features, labels
