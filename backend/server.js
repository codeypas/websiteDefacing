const express = require("express");
const cors = require("cors");
const { randomUUID } = require("crypto");
const { computeHash } = require("./utils/hash");
const { blockchainLogger } = require("./utils/blockchainLogger");
const { readStorage, writeStorage, summarizeStorage } = require("./lib/storage");
const { evaluateContent } = require("./ml/detector");

const app = express();
app.use(cors());
app.use(express.json());

const normalizeUrl = (value) => {
  try {
    return new URL(value).toString();
  } catch (error) {
    throw new Error("Provide a valid absolute URL");
  }
};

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
    if (index === storage.logs.length - 1) {
      storage.current = {
        ...storage.current,
        feedback
      };
    }
    await writeStorage(storage);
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
    const response = await fetch(normalized, { headers: { "User-Agent": "Defacement-Research/1.0" } });
    if (!response.ok) {
      return res.status(502).json({ message: `Failed to fetch ${normalized}` });
    }
    const html = await response.text();
    const hash = computeHash(html);
    const timestamp = new Date().toISOString();
    const storage = await readStorage();
    const nextStorage = {
      baseline: {
        url: normalized,
        hash,
        lastChecked: timestamp
      },
      current: {
        hash,
        lastChecked: timestamp,
        status: "safe",
        transactionId: null,
        feedback: null
      },
      logs: storage.logs
    };
    await writeStorage(nextStorage);
    res.json({ ...summarizeStorage(nextStorage), message: "Baseline hash recorded" });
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
    if (!storage.baseline) {
      return res.status(422).json({ message: "Start monitoring a website before checking." });
    }
    const response = await fetch(normalized, { headers: { "User-Agent": "Defacement-Research/1.0" } });
    if (!response.ok) {
      return res.status(502).json({ message: `Failed to fetch ${normalized}` });
    }
    const html = await response.text();
    const newHash = computeHash(html);
    const mlResult = await evaluateContent(html).catch(() => ({
      isMalicious: false,
      attackType: null,
      confidence: 0
    }));
    const mlDetected = mlResult.isMalicious;
    const isDefaced = mlDetected || newHash !== storage.baseline.hash;
    const timestamp = new Date().toISOString();
    const transaction = isDefaced ? blockchainLogger(newHash) : null;
    const newLog = {
      id: randomUUID(),
      url: normalized,
      oldHash: storage.current?.hash ?? storage.baseline.hash,
      newHash,
      status: isDefaced ? "defaced" : "safe",
      timestamp,
      transactionId: transaction?.transactionId ?? null,
      ml: mlResult,
      feedback: null
    };
    const nextStorage = {
      baseline: storage.baseline,
      current: {
        hash: newHash,
        lastChecked: timestamp,
        status: isDefaced ? "defaced" : "safe",
        transactionId: transaction?.transactionId ?? null,
        ml: mlResult,
        feedback: null
      },
      logs: [...storage.logs, newLog]
    };
    await writeStorage(nextStorage);
    const payload = {
      ...summarizeStorage(nextStorage),
      message: isDefaced ? "Defacement detected" : "Hashes match"
    };
    res.json(payload);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Defacement backend listening on http://localhost:${PORT}`);
});
