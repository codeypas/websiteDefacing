const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");

const { summarizeManifest, validateManifestEntries } = require("../ml/validate_manifest");

test("summarizeManifest reports label and category coverage", () => {
  const summary = summarizeManifest([
    {
      attack_family: "clean",
      label: "safe",
      metadata: { category: "docs" },
      source_type: "public_clean",
      split: "train"
    },
    {
      attack_family: "banner_message",
      label: "defaced",
      metadata: { category: "news" },
      source_type: "synthetic_attack",
      split: "validation"
    }
  ]);

  assert.equal(summary.rows, 2);
  assert.equal(summary.byLabel.safe, 1);
  assert.equal(summary.byLabel.defaced, 1);
  assert.equal(summary.byCategory.docs, 1);
  assert.equal(summary.byCategory.news, 1);
});

test("validateManifestEntries catches duplicate ids and missing baselines", async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "defacement-manifest-test-"));
  const htmlPath = path.join(tempDir, "page.html");
  await fs.writeFile(htmlPath, "<html><body>ok</body></html>");

  const records = [
    {
      sample_id: "sample-1",
      url: "https://example.com",
      source_type: "public_clean",
      label: "safe",
      attack_family: "clean",
      captured_at: "2026-03-30T00:00:00.000Z",
      html_path: htmlPath,
      split: "train"
    },
    {
      sample_id: "sample-1",
      url: "https://example.com/attack",
      source_type: "synthetic_attack",
      label: "defaced",
      attack_family: "banner_message",
      baseline_sample_id: "missing-baseline",
      captured_at: "2026-03-30T00:00:00.000Z",
      html_path: htmlPath,
      split: "train"
    }
  ];

  const result = await validateManifestEntries(records, tempDir);

  assert.ok(result.errors.some((entry) => entry.includes("duplicate sample_id")));
  assert.ok(result.errors.some((entry) => entry.includes("baseline_sample_id missing-baseline does not exist")));
});
