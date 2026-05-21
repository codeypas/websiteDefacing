const fs = require("fs/promises");
const path = require("path");
const { createHash } = require("crypto");

const STORAGE_PATH = process.env.STORAGE_PATH || path.join(__dirname, "..", "data", "storage.json");

const defaultState = {
  baseline: null,
  current: null,
  logs: []
};

async function ensureFile() {
  await fs.mkdir(path.dirname(STORAGE_PATH), { recursive: true });
  try {
    await fs.access(STORAGE_PATH);
  } catch {
    await fs.writeFile(STORAGE_PATH, JSON.stringify(defaultState, null, 2));
  }
}

async function readStorage() {
  await ensureFile();
  const content = await fs.readFile(STORAGE_PATH, "utf-8");
  const parsed = JSON.parse(content);
  return normalizeStorage(parsed);
}

async function writeStorage(state) {
  await ensureFile();
  await fs.writeFile(STORAGE_PATH, JSON.stringify(normalizeStorage(state), null, 2));
}

function summarizeStorage(state) {
  return {
    attackFamily: state.current?.attackFamily ?? "clean",
    url: state.baseline?.url ?? null,
    baselineHash: state.baseline?.hash ?? null,
    currentHash: state.current?.hash ?? null,
    currentSnapshot: state.current?.snapshot ?? null,
    confidence: state.current?.confidence ?? 0,
    lastChecked: state.current?.lastChecked ?? state.baseline?.lastChecked ?? null,
    modelVersion: state.current?.modelVersion ?? null,
    status: state.current?.status ?? null,
    signals: state.current?.signals ?? null,
    topSignals: state.current?.topSignals ?? [],
    transactionId: state.current?.transactionId ?? null,
    ml: state.current?.ml ?? null,
    feedback: state.current?.feedback ?? null,
    verdict: state.current?.status ?? null
  };
}

function createStableId(parts) {
  const payload = parts.filter(Boolean).join("|");
  return createHash("sha1").update(payload).digest("hex").slice(0, 24);
}

function normalizeModelPayload(ml) {
  if (!ml || typeof ml !== "object") {
    return null;
  }

  if ("verdictProbabilities" in ml || "attackFamily" in ml || "available" in ml) {
    return {
      attackFamily: ml.attackFamily || "clean",
      available: Boolean(ml.available),
      confidence: typeof ml.confidence === "number" ? ml.confidence : 0,
      modelVersion: ml.modelVersion || null,
      thresholds: ml.thresholds || { defaced: 0.72, suspicious: 0.42 },
      verdict: ml.verdict || "safe",
      verdictProbabilities: ml.verdictProbabilities || {
        defaced: 0,
        safe: 1,
        suspicious: 0
      }
    };
  }

  return {
    attackFamily: ml.attackType || "clean",
    available: typeof ml.isMalicious === "boolean",
    confidence: typeof ml.confidence === "number" ? ml.confidence : 0,
    modelVersion: null,
    thresholds: { defaced: 0.72, suspicious: 0.42 },
    verdict: ml.isMalicious ? "suspicious" : "safe",
    verdictProbabilities: {
      defaced: 0,
      safe: ml.isMalicious ? 0 : 1,
      suspicious: ml.isMalicious ? 1 : 0
    }
  };
}

function normalizeSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") {
    return null;
  }
  return {
    capturedAt: snapshot.capturedAt || snapshot.timestamp || null,
    hash: snapshot.hash || null,
    id: snapshot.id || createStableId([snapshot.url, snapshot.hash, snapshot.capturedAt]),
    screenshotPath: snapshot.screenshotPath || null,
    snapshotPath: snapshot.snapshotPath || null,
    sourceType: snapshot.sourceType || null,
    title: snapshot.title || null,
    url: snapshot.url || null
  };
}

function normalizeLog(log, index = 0) {
  const ml = normalizeModelPayload(log?.ml);
  const status = log?.status || log?.verdict || (ml?.verdict ?? "safe");
  const attackFamily = log?.attackFamily || ml?.attackFamily || log?.ml?.attackType || "clean";
  const confidence =
    typeof log?.confidence === "number"
      ? log.confidence
      : typeof log?.ml?.confidence === "number"
        ? log.ml.confidence
        : 0;
  const id = log?.id || createStableId([log?.timestamp, log?.url, log?.newHash, log?.oldHash, String(index)]);

  return {
    attackFamily,
    baselineSnapshot: normalizeSnapshot(log?.baselineSnapshot),
    confidence,
    currentSnapshot: normalizeSnapshot(log?.currentSnapshot),
    featureVector: log?.featureVector && typeof log.featureVector === "object" ? log.featureVector : {},
    feedback: log?.feedback || null,
    id,
    message: log?.message || null,
    ml,
    modelVersion: log?.modelVersion || ml?.modelVersion || null,
    newHash: log?.newHash || null,
    oldHash: log?.oldHash || null,
    score: typeof log?.score === "number" ? log.score : confidence,
    signals: log?.signals && typeof log.signals === "object" ? log.signals : {},
    status,
    timestamp: log?.timestamp || null,
    topSignals: Array.isArray(log?.topSignals) ? log.topSignals : [],
    transactionId: log?.transactionId || null,
    url: log?.url || null,
    verdict: log?.verdict || status
  };
}

function normalizeCurrent(current, baseline) {
  if (!current || typeof current !== "object") {
    return null;
  }
  const ml = normalizeModelPayload(current.ml);
  return {
    attackFamily: current.attackFamily || ml?.attackFamily || "clean",
    confidence: typeof current.confidence === "number" ? current.confidence : ml?.confidence || 0,
    feedback: current.feedback || null,
    hash: current.hash || baseline?.hash || null,
    lastChecked: current.lastChecked || baseline?.lastChecked || null,
    ml,
    modelVersion: current.modelVersion || ml?.modelVersion || null,
    signals: current.signals && typeof current.signals === "object" ? current.signals : null,
    snapshot: normalizeSnapshot(current.snapshot),
    status: current.status || current.verdict || ml?.verdict || "safe",
    topSignals: Array.isArray(current.topSignals) ? current.topSignals : [],
    transactionId: current.transactionId || null
  };
}

function normalizeBaseline(baseline) {
  if (!baseline || typeof baseline !== "object") {
    return null;
  }
  return {
    hash: baseline.hash || null,
    lastChecked: baseline.lastChecked || null,
    snapshot: normalizeSnapshot(baseline.snapshot),
    snapshotPath: baseline.snapshotPath || baseline.snapshot?.snapshotPath || null,
    url: baseline.url || baseline.snapshot?.url || null
  };
}

function normalizeStorage(parsed) {
  const baseline = normalizeBaseline(parsed?.baseline);
  const logs = Array.isArray(parsed?.logs) ? parsed.logs.map((log, index) => normalizeLog(log, index)) : [];
  return {
    baseline,
    current: normalizeCurrent(parsed?.current, baseline),
    logs
  };
}

module.exports = { readStorage, writeStorage, summarizeStorage, normalizeLog, normalizeStorage };
