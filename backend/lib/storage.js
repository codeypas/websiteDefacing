const fs = require("fs/promises");
const path = require("path");

const STORAGE_PATH = path.join(__dirname, "..", "data", "storage.json");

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
  return {
    baseline: parsed.baseline || null,
    current: parsed.current || null,
    logs: Array.isArray(parsed.logs) ? parsed.logs : []
  };
}

async function writeStorage(state) {
  await ensureFile();
  await fs.writeFile(STORAGE_PATH, JSON.stringify(state, null, 2));
}

function summarizeStorage(state) {
  return {
    url: state.baseline?.url ?? null,
    baselineHash: state.baseline?.hash ?? null,
    currentHash: state.current?.hash ?? null,
    lastChecked: state.current?.lastChecked ?? state.baseline?.lastChecked ?? null,
    status: state.current?.status ?? null,
    transactionId: state.current?.transactionId ?? null,
    ml: state.current?.ml ?? null,
    feedback: state.current?.feedback ?? null
  };
}

module.exports = { readStorage, writeStorage, summarizeStorage };
