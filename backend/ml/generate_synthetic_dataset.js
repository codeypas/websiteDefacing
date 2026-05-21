const fs = require("fs/promises");
const path = require("path");
const { randomUUID } = require("crypto");

const { createSnapshotFromHtml, loadSnapshot } = require("./runtime/artifacts");
const { createSyntheticVariants } = require("./runtime/mutations");

const MODULE_DIR = __dirname;
const DATA_DIR = path.join(MODULE_DIR, "data");
const DEFAULT_MANIFEST_PATH = path.join(DATA_DIR, "manifest.json");

async function readManifest(manifestPath) {
  return JSON.parse(await fs.readFile(manifestPath, "utf-8"));
}

async function writeManifest(manifestPath, manifest) {
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
}

function isSynthetic(record) {
  return record.source_type === "synthetic_attack" || record.source_type === "synthetic_benign";
}

async function main() {
  const manifestPath = process.argv[2] || DEFAULT_MANIFEST_PATH;
  const manifest = await readManifest(manifestPath);
  const manifestDir = path.dirname(manifestPath);
  const cleanRows = manifest.filter((record) => record.label === "safe" && !isSynthetic(record));
  const retained = manifest.filter((record) => !isSynthetic(record));

  for (const record of cleanRows) {
    const baseline = record.snapshot_path ? await loadSnapshot(record.snapshot_path) : null;
    const htmlPath = record.html_path
      ? path.isAbsolute(record.html_path)
        ? record.html_path
        : path.join(manifestDir, record.html_path)
      : null;
    const html = baseline?.html || (htmlPath ? await fs.readFile(htmlPath, "utf-8") : "");
    const variants = createSyntheticVariants({ html, url: record.url });
    const benign = await createSnapshotFromHtml({
      html,
      sourceType: "synthetic_benign",
      url: record.url
    });
    retained.push({
      attack_family: "clean",
      baseline_sample_id: record.sample_id,
      captured_at: benign.capturedAt,
      html_path: benign.htmlPath,
      metadata: {
        ...(record.metadata || {}),
        mutationId: randomUUID(),
        mutationType: "benign_re_render"
      },
      sample_id: `benign-${randomUUID()}`,
      screenshot_path: benign.screenshotPath,
      snapshot_path: benign.snapshotPath,
      source_type: "synthetic_benign",
      split: record.split || "train",
      url: record.url,
      label: "safe"
    });

    for (const variant of variants) {
      const snapshot = await createSnapshotFromHtml({
        html: variant.html,
        sourceType: "synthetic_attack",
        url: record.url
      });
      retained.push({
        attack_family: variant.attackFamily,
        baseline_sample_id: record.sample_id,
        captured_at: snapshot.capturedAt,
        html_path: snapshot.htmlPath,
        metadata: {
          ...(record.metadata || {}),
          ...variant.metadata
        },
        sample_id: `${variant.attackFamily}-${randomUUID()}`,
        screenshot_path: snapshot.screenshotPath,
        snapshot_path: snapshot.snapshotPath,
        source_type: "synthetic_attack",
        split: record.split || "train",
        url: record.url,
        label: variant.label
      });
    }
    console.log(`Generated synthetic variants for ${record.url}`);
  }

  await writeManifest(manifestPath, retained);
  console.log(`Updated manifest at ${manifestPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
