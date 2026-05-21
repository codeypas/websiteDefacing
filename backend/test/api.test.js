const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");

async function createFixtureStorage() {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "defacement-api-test-"));
  const storagePath = path.join(tempDir, "storage.json");
  const feedbackPath = path.join(tempDir, "feedback.json");

  await fs.writeFile(
    storagePath,
    JSON.stringify(
      {
        baseline: {
          hash: "baseline-hash",
          lastChecked: "2026-03-30T00:00:00.000Z",
          url: "https://example.com"
        },
        current: {
          hash: "baseline-hash",
          lastChecked: "2026-03-30T00:00:00.000Z",
          status: "safe"
        },
        logs: [
          {
            url: "https://example.com",
            oldHash: "old-hash",
            newHash: "new-hash",
            status: "defaced",
            timestamp: "2026-03-30T00:10:00.000Z",
            transactionId: "tx-123",
            ml: {
              confidence: 0.77,
              isMalicious: true,
              attackType: "legacy-script"
            }
          }
        ]
      },
      null,
      2
    )
  );

  return {
    feedbackPath,
    storagePath
  };
}

async function loadModulesWithFixture() {
  const fixture = await createFixtureStorage();
  process.env.STORAGE_PATH = fixture.storagePath;
  process.env.FEEDBACK_QUEUE_PATH = fixture.feedbackPath;
  delete require.cache[require.resolve("../lib/storage")];
  delete require.cache[require.resolve("../ml/runtime/feedback")];
  const storage = require("../lib/storage");
  const feedback = require("../ml/runtime/feedback");
  return { feedback, fixture, storage };
}

test("normalizeStorage upgrades legacy log records into the frontend-safe shape", async () => {
  const { storage } = await loadModulesWithFixture();
  const state = await storage.readStorage();

  assert.equal(state.logs.length, 1);
  const [log] = state.logs;
  assert.ok(log.id);
  assert.equal(log.status, "defaced");
  assert.equal(log.attackFamily, "legacy-script");
  assert.equal(log.confidence, 0.77);
  assert.deepEqual(log.signals, {});
  assert.deepEqual(log.topSignals, []);
  assert.equal(log.modelVersion, null);
});

test("appendFeedbackRecord exports normalized reviewed alerts", async () => {
  const { feedback, fixture, storage } = await loadModulesWithFixture();
  const state = await storage.readStorage();
  const [log] = state.logs;
  log.feedback = "confirmed";

  await feedback.appendFeedbackRecord(log);

  const feedbackQueue = JSON.parse(await fs.readFile(fixture.feedbackPath, "utf-8"));
  assert.equal(feedbackQueue.length, 1);
  assert.equal(feedbackQueue[0].feedback, "confirmed");
  assert.equal(feedbackQueue[0].id, log.id);
  assert.equal(feedbackQueue[0].attackFamily, "legacy-script");
});
