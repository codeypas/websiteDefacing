const fs = require("fs/promises");
const path = require("path");
const { randomUUID } = require("crypto");

const { createSnapshotFromRemoteUrl } = require("./runtime/artifacts");

const MODULE_DIR = __dirname;
const DATA_DIR = path.join(MODULE_DIR, "data");
const DEFAULT_URLS_PATH = path.join(DATA_DIR, "seed_urls.js");
const DEFAULT_MANIFEST_PATH = path.join(DATA_DIR, "manifest.json");
const DEFAULT_REPORT_PATH = path.join(DATA_DIR, "collection_report.json");

function toInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadModule(filePath) {
  delete require.cache[require.resolve(filePath)];
  return require(filePath);
}

function normalizeEntry(entry) {
  if (typeof entry === "string") {
    return {
      category: "general",
      metadata: {},
      split: "train",
      sourceType: "public_clean",
      url: entry
    };
  }
  return {
    category: entry.category || "general",
    metadata: entry.metadata && typeof entry.metadata === "object" ? entry.metadata : {},
    split: entry.split || "train",
    sourceType: entry.sourceType || "public_clean",
    url: entry.url
  };
}

function flattenSeedConfig(seedConfig) {
  if (Array.isArray(seedConfig)) {
    return seedConfig;
  }

  if (seedConfig?.seeds && Array.isArray(seedConfig.seeds)) {
    return seedConfig.seeds;
  }

  if (seedConfig && typeof seedConfig === "object") {
    return Object.entries(seedConfig).flatMap(([category, entries]) => {
      if (!Array.isArray(entries)) {
        return [];
      }
      return entries.map((entry) =>
        typeof entry === "string"
          ? { category, url: entry }
          : {
              ...entry,
              category: entry.category || category
            }
      );
    });
  }

  return [];
}

async function readDataFile(filePath, fallback) {
  try {
    if (filePath.endsWith(".js") || filePath.endsWith(".cjs")) {
      return loadModule(filePath);
    }
    return JSON.parse(await fs.readFile(filePath, "utf-8"));
  } catch (error) {
    return fallback;
  }
}

async function saveManifest(manifestPath, records) {
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });
  await fs.writeFile(manifestPath, JSON.stringify(records, null, 2));
}

function snapshotToManifestEntry(snapshot, metadata) {
  return {
    attack_family: "clean",
    baseline_sample_id: null,
    captured_at: snapshot.capturedAt,
    html_path: snapshot.htmlPath,
    metadata: metadata || {},
    sample_id: `clean-${randomUUID()}`,
    screenshot_path: snapshot.screenshotPath,
    snapshot_path: snapshot.snapshotPath,
    source_type: metadata?.sourceType || "public_clean",
    split: metadata?.split || "train",
    url: snapshot.url,
    label: "safe"
  };
}

function createExistingKey(record) {
  const category = record?.metadata?.category || "general";
  const batch = record?.metadata?.collectionBatch || "legacy";
  return `${record?.url || ""}|${record?.source_type || "public_clean"}|${category}|${batch}`;
}

function limitEntries(entries, maxPerCategory, maxUrls) {
  const categoryCounts = new Map();
  const limited = [];

  for (const entry of entries) {
    const current = categoryCounts.get(entry.category) || 0;
    if (maxPerCategory && current >= maxPerCategory) {
      continue;
    }
    limited.push(entry);
    categoryCounts.set(entry.category, current + 1);
    if (maxUrls && limited.length >= maxUrls) {
      break;
    }
  }

  return limited;
}

async function writeReport(reportPath, report) {
  await fs.mkdir(path.dirname(reportPath), { recursive: true });
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
}

async function captureWithRetries(entry, options) {
  const { requestTimeoutMs, retryCount, retryDelayMs } = options;
  let lastError = null;

  for (let attempt = 1; attempt <= retryCount; attempt += 1) {
    try {
      const snapshot = await createSnapshotFromRemoteUrl({
        sourceType: entry.sourceType,
        timeoutMs: requestTimeoutMs,
        url: entry.url
      });
      return {
        attempts: attempt,
        snapshot
      };
    } catch (error) {
      lastError = error;
      if (attempt < retryCount) {
        await delay(retryDelayMs);
      }
    }
  }

  throw new Error(lastError?.message || `Failed to capture ${entry.url}`);
}

function summarizeBy(records, selector) {
  return records.reduce((accumulator, record) => {
    const key = selector(record);
    accumulator[key] = (accumulator[key] || 0) + 1;
    return accumulator;
  }, {});
}

async function main() {
  const urlsPath = process.argv[2] || DEFAULT_URLS_PATH;
  const manifestPath = process.argv[3] || DEFAULT_MANIFEST_PATH;
  const reportPath = process.argv[4] || DEFAULT_REPORT_PATH;
  const collectionBatch = process.env.COLLECTION_BATCH || new Date().toISOString().slice(0, 10);
  const allowDuplicates = process.env.ALLOW_DUPLICATE_SNAPSHOTS === "1";
  const retryCount = Math.max(1, toInteger(process.env.COLLECT_RETRY_COUNT, 3));
  const retryDelayMs = Math.max(0, toInteger(process.env.COLLECT_RETRY_DELAY_MS, 1500));
  const requestTimeoutMs = Math.max(1000, toInteger(process.env.COLLECT_TIMEOUT_MS, 30000));
  const maxPerCategory = Math.max(0, toInteger(process.env.MAX_PER_CATEGORY, 0));
  const maxUrls = Math.max(0, toInteger(process.env.MAX_URLS, 0));
  const rawSeedConfig = await readDataFile(urlsPath, []);
  const seedUrls = limitEntries(flattenSeedConfig(rawSeedConfig).map(normalizeEntry), maxPerCategory, maxUrls);
  const existing = await readDataFile(manifestPath, []);
  const manifest = Array.isArray(existing) ? existing : [];
  const existingKeys = new Set(manifest.map(createExistingKey));
  const successes = [];
  const failures = [];

  for (const entry of seedUrls) {
    if (!entry.url) {
      continue;
    }

    const metadata = {
      ...entry.metadata,
      category: entry.category,
      collectionBatch,
      sourceType: entry.sourceType,
      split: entry.split
    };
    const dedupeKey = `${entry.url}|${entry.sourceType}|${entry.category}|${collectionBatch}`;
    if (!allowDuplicates && existingKeys.has(dedupeKey)) {
      console.log(`Skipped ${entry.url} (${entry.category}) because it already exists for batch ${collectionBatch}`);
      continue;
    }

    try {
      const { attempts, snapshot } = await captureWithRetries(entry, {
        requestTimeoutMs,
        retryCount,
        retryDelayMs
      });
      manifest.push(snapshotToManifestEntry(snapshot, metadata));
      existingKeys.add(dedupeKey);
      successes.push({
        attempts,
        category: entry.category,
        split: entry.split,
        url: entry.url
      });
      await saveManifest(manifestPath, manifest);
      console.log(`Captured ${entry.url} [${entry.category}] in ${attempts} attempt(s)`);
    } catch (error) {
      failures.push({
        category: entry.category,
        error: error.message,
        split: entry.split,
        url: entry.url
      });
      console.error(`Failed ${entry.url} [${entry.category}]: ${error.message}`);
    }
  }

  await saveManifest(manifestPath, manifest);
  await writeReport(reportPath, {
    batch: collectionBatch,
    failures,
    manifestPath,
    requestTimeoutMs,
    retryCount,
    retryDelayMs,
    seedCatalogPath: urlsPath,
    seedsAttempted: seedUrls.length,
    seedsCaptured: successes.length,
    seedsFailed: failures.length,
    summary: {
      byCategory: summarizeBy(successes, (record) => record.category),
      bySplit: summarizeBy(successes, (record) => record.split)
    }
  });
  console.log(`Saved manifest to ${manifestPath}`);
  console.log(`Saved collection report to ${reportPath}`);

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
