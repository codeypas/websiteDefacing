const fs = require("fs/promises");
const path = require("path");

const FEEDBACK_QUEUE_PATH = process.env.FEEDBACK_QUEUE_PATH || path.join(__dirname, "..", "data", "feedback_queue.json");

async function ensureQueueFile() {
  await fs.mkdir(path.dirname(FEEDBACK_QUEUE_PATH), { recursive: true });
  try {
    await fs.access(FEEDBACK_QUEUE_PATH);
  } catch (error) {
    await fs.writeFile(FEEDBACK_QUEUE_PATH, "[]");
  }
}

async function appendFeedbackRecord(logEntry) {
  await ensureQueueFile();
  const payload = JSON.parse(await fs.readFile(FEEDBACK_QUEUE_PATH, "utf-8"));
  payload.push({
    attackFamily: logEntry.attackFamily || "clean",
    baselineSnapshotPath: logEntry.baselineSnapshot?.snapshotPath || null,
    confidence: logEntry.confidence ?? 0,
    currentSnapshotPath: logEntry.currentSnapshot?.snapshotPath || null,
    exportedAt: new Date().toISOString(),
    featureVector: logEntry.featureVector || {},
    feedback: logEntry.feedback,
    id: logEntry.id,
    label: logEntry.feedback === "false-positive" ? "safe" : logEntry.verdict || logEntry.status || "suspicious",
    modelVersion: logEntry.modelVersion || null,
    timestamp: logEntry.timestamp,
    url: logEntry.url
  });
  await fs.writeFile(FEEDBACK_QUEUE_PATH, JSON.stringify(payload, null, 2));
}

module.exports = {
  FEEDBACK_QUEUE_PATH,
  appendFeedbackRecord
};
