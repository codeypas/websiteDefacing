const fs = require("fs/promises");
const path = require("path");

const DEFAULT_MANIFEST_PATH = path.join(__dirname, "data", "manifest.json");

async function readManifest(manifestPath) {
  return JSON.parse(await fs.readFile(manifestPath, "utf-8"));
}

function countBy(records, selector) {
  return records.reduce((accumulator, record) => {
    const key = selector(record);
    accumulator[key] = (accumulator[key] || 0) + 1;
    return accumulator;
  }, {});
}

function toCategory(record) {
  return record?.metadata?.category || "uncategorized";
}

function isAbsoluteUrl(value) {
  try {
    new URL(value);
    return true;
  } catch (error) {
    return false;
  }
}

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch (error) {
    return false;
  }
}

function resolveManifestPath(manifestDir, filePath) {
  if (!filePath) {
    return null;
  }
  return path.isAbsolute(filePath) ? filePath : path.join(manifestDir, filePath);
}

async function validateManifestEntries(records, manifestDir) {
  const errors = [];
  const warnings = [];
  const seenSampleIds = new Set();
  const sampleIds = new Set(records.map((record) => record.sample_id).filter(Boolean));

  for (const [index, record] of records.entries()) {
    const prefix = `record[${index}]`;

    if (!record || typeof record !== "object") {
      errors.push(`${prefix}: expected object record`);
      continue;
    }

    if (!record.sample_id) {
      errors.push(`${prefix}: missing sample_id`);
    } else if (seenSampleIds.has(record.sample_id)) {
      errors.push(`${prefix}: duplicate sample_id ${record.sample_id}`);
    } else {
      seenSampleIds.add(record.sample_id);
    }

    if (!record.url || !isAbsoluteUrl(record.url)) {
      errors.push(`${prefix}: invalid or missing absolute url`);
    }
    if (!record.source_type) {
      errors.push(`${prefix}: missing source_type`);
    }
    if (!record.label) {
      errors.push(`${prefix}: missing label`);
    }
    if (!record.captured_at) {
      errors.push(`${prefix}: missing captured_at`);
    }

    if (record.baseline_sample_id && !sampleIds.has(record.baseline_sample_id)) {
      errors.push(`${prefix}: baseline_sample_id ${record.baseline_sample_id} does not exist`);
    }

    if (record.label === "safe" && record.attack_family && record.attack_family !== "clean") {
      warnings.push(`${prefix}: safe sample has non-clean attack_family ${record.attack_family}`);
    }

    if ((record.source_type === "synthetic_attack" || record.source_type === "synthetic_benign") && !record.baseline_sample_id) {
      warnings.push(`${prefix}: synthetic sample is missing baseline_sample_id`);
    }

    for (const fieldName of ["html_path", "snapshot_path", "screenshot_path"]) {
      const filePath = resolveManifestPath(manifestDir, record[fieldName]);
      if (!filePath) {
        continue;
      }
      if (!(await pathExists(filePath))) {
        errors.push(`${prefix}: ${fieldName} file does not exist at ${filePath}`);
      }
    }
  }

  return { errors, warnings };
}

function summarizeManifest(records) {
  return {
    byAttackFamily: countBy(records, (record) => record.attack_family || "clean"),
    byCategory: countBy(records, toCategory),
    byLabel: countBy(records, (record) => record.label || "unknown"),
    bySourceType: countBy(records, (record) => record.source_type || "unknown"),
    bySplit: countBy(records, (record) => record.split || "unspecified"),
    rows: records.length
  };
}

async function main() {
  const manifestPath = process.argv[2] || DEFAULT_MANIFEST_PATH;
  const manifestDir = path.dirname(manifestPath);
  const records = await readManifest(manifestPath);
  if (!Array.isArray(records)) {
    throw new Error("Manifest must be a JSON array");
  }

  const summary = summarizeManifest(records);
  const validation = await validateManifestEntries(records, manifestDir);

  console.log(JSON.stringify({ summary, ...validation }, null, 2));

  if (validation.errors.length > 0) {
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = {
  summarizeManifest,
  validateManifestEntries
};
