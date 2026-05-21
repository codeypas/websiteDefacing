const fs = require("fs/promises");
const path = require("path");

const { hydrateSnapshotFromAssets, loadSnapshot } = require("./runtime/artifacts");
const { buildComparisonFeatures } = require("./runtime/signals");

const MODULE_DIR = __dirname;
const DATA_DIR = path.join(MODULE_DIR, "data");
const DEFAULT_MANIFEST_PATH = path.join(DATA_DIR, "manifest.json");
const DEFAULT_ROWS_PATH = path.join(DATA_DIR, "training_rows.json");

async function readManifest(manifestPath) {
  return JSON.parse(await fs.readFile(manifestPath, "utf-8"));
}

function bySampleId(records) {
  return records.reduce((accumulator, record) => {
    accumulator[record.sample_id] = record;
    return accumulator;
  }, {});
}

function toAttackFamily(record) {
  return record.attack_family || "clean";
}

async function resolveSnapshot(record, manifestDir) {
  if (record.snapshot_path) {
    return loadSnapshot(path.isAbsolute(record.snapshot_path) ? record.snapshot_path : path.join(manifestDir, record.snapshot_path));
  }
  return hydrateSnapshotFromAssets(
    {
      capturedAt: record.captured_at,
      htmlPath: record.html_path,
      sampleId: record.sample_id,
      screenshotPath: record.screenshot_path,
      sourceType: record.source_type,
      url: record.url
    },
    manifestDir
  );
}

async function main() {
  const manifestPath = process.argv[2] || DEFAULT_MANIFEST_PATH;
  const rowsPath = process.argv[3] || DEFAULT_ROWS_PATH;
  const manifestDir = path.dirname(manifestPath);
  const manifest = await readManifest(manifestPath);
  const recordsById = bySampleId(manifest);
  const rows = [];

  for (const record of manifest) {
    const snapshot = await resolveSnapshot(record, manifestDir);
    let baselineSnapshot = snapshot;
    if (record.baseline_sample_id && recordsById[record.baseline_sample_id]) {
      baselineSnapshot = await resolveSnapshot(recordsById[record.baseline_sample_id], manifestDir);
    }

    const comparison = await buildComparisonFeatures({
      baselineSnapshot,
      currentSnapshot: snapshot,
      repeatedAlertCount: 0
    });

    rows.push({
      attackFamily: toAttackFamily(record),
      category: record?.metadata?.category || "uncategorized",
      features: comparison.features,
      group: new URL(record.url).host,
      label: record.label,
      sampleId: record.sample_id,
      signals: comparison.signals,
      sourceType: record.source_type,
      url: record.url
    });
  }

  await fs.mkdir(path.dirname(rowsPath), { recursive: true });
  await fs.writeFile(rowsPath, JSON.stringify(rows, null, 2));
  console.log(`Saved ${rows.length} training rows to ${rowsPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
