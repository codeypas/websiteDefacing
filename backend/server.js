const express = require("express");
const cors = require("cors");
const { randomUUID } = require("crypto");

const { blockchainLogger } = require("./utils/blockchainLogger");
const { readStorage, writeStorage, summarizeStorage } = require("./lib/storage");
const { evaluateContent } = require("./ml/detector");
const { createSnapshotFromRemoteUrl, loadSnapshot, toStoredSnapshotRef } = require("./ml/runtime/artifacts");
const { appendFeedbackRecord } = require("./ml/runtime/feedback");
const { buildComparisonFeatures } = require("./ml/runtime/signals");

const normalizeUrl = (value) => {
  try {
    return new URL(value).toString();
  } catch (error) {
    throw new Error("Provide a valid absolute URL");
  }
};

const emptyModelResult = {
  attackFamily: "clean",
  available: false,
  confidence: 0,
  modelVersion: null,
  thresholds: {
    defaced: 0.72,
    suspicious: 0.42
  },
  verdict: "safe",
  verdictProbabilities: {
    defaced: 0,
    safe: 1,
    suspicious: 0
  }
};

function verdictRank(value) {
  if (value === "defaced") {
    return 2;
  }
  if (value === "suspicious") {
    return 1;
  }
  return 0;
}

function buildUserMessage(verdict) {
  if (verdict === "defaced") {
    return "High-risk defacement detected";
  }
  if (verdict === "suspicious") {
    return "Suspicious change detected";
  }
  return "No risky defacement signals detected";
}

function combineDetection({ heuristic, mlResult }) {
  const model = mlResult?.available ? mlResult : emptyModelResult;
  const probabilities = model.verdictProbabilities || emptyModelResult.verdictProbabilities;
  const thresholds = model.thresholds || emptyModelResult.thresholds || { suspicious: 0.42, defaced: 0.72 };
  const modelSeverity = (probabilities.defaced || 0) + (probabilities.suspicious || 0) * 0.55;
  const combinedScore = model.available ? Math.min(1, heuristic.score * 0.45 + modelSeverity * 0.55) : heuristic.score;

  let verdict = "safe";
  if (
    combinedScore >= thresholds.defaced ||
    (heuristic.verdict === "defaced" && combinedScore >= 0.58) ||
    (model.verdict === "defaced" && combinedScore >= 0.62)
  ) {
    verdict = "defaced";
  } else if (
    combinedScore >= thresholds.suspicious ||
    verdictRank(heuristic.verdict) >= 1 ||
    verdictRank(model.verdict) >= 1
  ) {
    verdict = "suspicious";
  }

  const attackFamily =
    verdict === "safe"
      ? "clean"
      : model.available && model.attackFamily && model.attackFamily !== "clean"
        ? model.attackFamily
        : heuristic.attackFamily;

  return {
    attackFamily,
    confidence: Number(Math.max(combinedScore, model.confidence || 0, heuristic.confidence || 0).toFixed(4)),
    ml: model,
    modelVersion: model.modelVersion,
    score: Number(combinedScore.toFixed(4)),
    topSignals: heuristic.reasons.slice(0, 5).map((reason) => reason.label),
    verdict
  };
}

function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/api/status", async (req, res) => {
    try {
      const storage = await readStorage();
      res.json(summarizeStorage(storage));
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/logs", async (req, res) => {
    try {
      const storage = await readStorage();
      res.json({ logs: storage.logs });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/feedback", async (req, res) => {
    try {
      const { id, feedback } = req.body;
      if (!id || typeof id !== "string") {
        return res.status(400).json({ message: "Log ID is required" });
      }
      const allowed = ["false-positive", "confirmed"];
      if (!allowed.includes(feedback)) {
        return res.status(400).json({ message: "Invalid feedback value" });
      }

      const storage = await readStorage();
      const index = storage.logs.findIndex((entry) => entry.id === id);
      if (index === -1) {
        return res.status(404).json({ message: "Log entry not found" });
      }

      storage.logs[index].feedback = feedback;
      if (index === storage.logs.length - 1 && storage.current) {
        storage.current = {
          ...storage.current,
          feedback
        };
      }

      await writeStorage(storage);
      await appendFeedbackRecord(storage.logs[index]);
      res.json({ message: "Feedback saved", id, feedback });
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/monitor", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url || typeof url !== "string") {
        return res.status(400).json({ message: "URL is required" });
      }

      const normalized = normalizeUrl(url.trim());
      const snapshot = await createSnapshotFromRemoteUrl({
        sourceType: "baseline_capture",
        url: normalized
      });
      const snapshotRef = toStoredSnapshotRef(snapshot);
      const storage = await readStorage();
      const nextStorage = {
        baseline: {
          hash: snapshot.hash,
          lastChecked: snapshot.capturedAt,
          snapshot: snapshotRef,
          snapshotPath: snapshot.snapshotPath,
          url: normalized
        },
        current: {
          attackFamily: "clean",
          confidence: 0,
          feedback: null,
          hash: snapshot.hash,
          lastChecked: snapshot.capturedAt,
          ml: emptyModelResult,
          modelVersion: null,
          signals: null,
          snapshot: snapshotRef,
          status: "safe",
          topSignals: [],
          transactionId: null
        },
        logs: storage.logs
      };

      await writeStorage(nextStorage);
      res.json({
        ...summarizeStorage(nextStorage),
        message: "Baseline bundle recorded"
      });
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/check", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url || typeof url !== "string") {
        return res.status(400).json({ message: "URL is required" });
      }

      const normalized = normalizeUrl(url.trim());
      const storage = await readStorage();
      if (!storage.baseline?.snapshotPath) {
        return res.status(422).json({ message: "Record a fresh baseline before running hybrid checks." });
      }

      const baselineSnapshot = await loadSnapshot(storage.baseline.snapshotPath);
      const currentSnapshot = await createSnapshotFromRemoteUrl({
        sourceType: "runtime_check",
        url: normalized
      });
      const repeatedAlertCount = storage.logs.filter(
        (entry) => entry.url === normalized && ["suspicious", "defaced"].includes(entry.status)
      ).length;
      const comparison = await buildComparisonFeatures({
        baselineSnapshot,
        currentSnapshot,
        repeatedAlertCount
      });
      const mlResult = await evaluateContent(comparison.features).catch(() => emptyModelResult);
      const detection = combineDetection({
        heuristic: comparison.heuristic,
        mlResult
      });
      const timestamp = new Date().toISOString();
      const transaction = detection.verdict === "defaced" ? blockchainLogger(currentSnapshot.hash) : null;
      const currentSnapshotRef = toStoredSnapshotRef(currentSnapshot);
      const newLog = {
        attackFamily: detection.attackFamily,
        baselineSnapshot: toStoredSnapshotRef(baselineSnapshot),
        confidence: detection.confidence,
        currentSnapshot: currentSnapshotRef,
        featureVector: comparison.features,
        feedback: null,
        id: randomUUID(),
        message: buildUserMessage(detection.verdict),
        ml: detection.ml,
        modelVersion: detection.modelVersion,
        newHash: currentSnapshot.hash,
        oldHash: storage.current?.hash ?? storage.baseline.hash,
        score: detection.score,
        signals: comparison.signals,
        status: detection.verdict,
        timestamp,
        topSignals: detection.topSignals,
        transactionId: transaction?.transactionId ?? null,
        url: normalized,
        verdict: detection.verdict
      };
      const nextStorage = {
        baseline: storage.baseline,
        current: {
          attackFamily: detection.attackFamily,
          confidence: detection.confidence,
          feedback: null,
          hash: currentSnapshot.hash,
          lastChecked: timestamp,
          ml: detection.ml,
          modelVersion: detection.modelVersion,
          signals: comparison.signals,
          snapshot: currentSnapshotRef,
          status: detection.verdict,
          topSignals: detection.topSignals,
          transactionId: transaction?.transactionId ?? null
        },
        logs: [...storage.logs, newLog]
      };

      await writeStorage(nextStorage);
      res.json({
        ...summarizeStorage(nextStorage),
        attackFamily: detection.attackFamily,
        confidence: detection.confidence,
        message: buildUserMessage(detection.verdict),
        modelVersion: detection.modelVersion,
        signals: comparison.signals,
        topSignals: detection.topSignals,
        verdict: detection.verdict
      });
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  });

  return app;
}

const app = createApp();

function startServer(port = process.env.PORT || 4000) {
  return app.listen(port, () => {
    console.log(`Defacement backend listening on http://localhost:${port}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  createApp,
  startServer
};
