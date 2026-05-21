const fs = require("fs/promises");
const path = require("path");
const { randomUUID } = require("crypto");

const { capturePageScreenshot, renderHtmlScreenshot } = require("./browser");
const { hydrateSnapshot } = require("./signals");

const ARTIFACT_ROOT = path.join(__dirname, "..", "..", "data", "artifacts");

async function ensureDirectory(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

function createSnapshotId(prefix = "snapshot") {
  return `${prefix}-${Date.now()}-${randomUUID()}`;
}

function toStoredSnapshotRef(snapshot) {
  return {
    capturedAt: snapshot.capturedAt,
    hash: snapshot.hash,
    id: snapshot.id,
    screenshotPath: snapshot.screenshotPath,
    snapshotPath: snapshot.snapshotPath,
    sourceType: snapshot.sourceType,
    title: snapshot.stats.title,
    url: snapshot.url
  };
}

async function persistSnapshotFiles({ html, renderedHtml, snapshotDir }) {
  const htmlPath = path.join(snapshotDir, "page.html");
  const renderedHtmlPath = path.join(snapshotDir, "rendered.html");
  await fs.writeFile(htmlPath, html || "");
  if (renderedHtml) {
    await fs.writeFile(renderedHtmlPath, renderedHtml);
  }
  return {
    htmlPath,
    renderedHtmlPath: renderedHtml ? renderedHtmlPath : null
  };
}

function createRequestTimeoutSignal(timeoutMs) {
  if (!timeoutMs || typeof AbortSignal?.timeout !== "function") {
    return undefined;
  }
  return AbortSignal.timeout(timeoutMs);
}

async function createSnapshotFromRemoteUrl({ sourceType = "runtime_capture", timeoutMs = 30000, url }) {
  const response = await fetch(url, {
    headers: { "User-Agent": "Defacement-Research/2.0" },
    signal: createRequestTimeoutSignal(timeoutMs)
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}`);
  }
  const html = await response.text();
  return createSnapshotFromHtml({
    html,
    sourceType,
    timeoutMs,
    url
  });
}

async function createSnapshotFromHtml({ html, sourceType = "runtime_capture", timeoutMs = 30000, url }) {
  const capturedAt = new Date().toISOString();
  const snapshotId = createSnapshotId(sourceType.replace(/[^a-z0-9]+/gi, "-"));
  const snapshotDir = path.join(ARTIFACT_ROOT, snapshotId);
  await ensureDirectory(snapshotDir);
  const screenshotPath = path.join(snapshotDir, "screenshot.png");
  let renderedHtml = null;
  let renderError = null;

  try {
    const screenshotResult =
      sourceType === "synthetic_attack" || sourceType === "synthetic_benign"
        ? await renderHtmlScreenshot({ baseUrl: url, html, outputPath: screenshotPath, timeoutMs })
        : await capturePageScreenshot({ outputPath: screenshotPath, timeoutMs, url });
    renderedHtml = screenshotResult.renderedHtml;
  } catch (error) {
    renderError = error.message;
  }

  const { htmlPath, renderedHtmlPath } = await persistSnapshotFiles({
    html,
    renderedHtml,
    snapshotDir
  });
  const snapshot = await hydrateSnapshot({
    capturedAt,
    html,
    id: snapshotId,
    renderError,
    screenshotPath: renderError ? null : screenshotPath,
    sourceType,
    url
  });
  snapshot.htmlPath = htmlPath;
  snapshot.renderedHtmlPath = renderedHtmlPath;
  snapshot.snapshotPath = path.join(snapshotDir, "snapshot.json");
  snapshot.renderErrorMessage = renderError;
  await fs.writeFile(snapshot.snapshotPath, JSON.stringify(snapshot, null, 2));
  return snapshot;
}

async function loadSnapshot(snapshotPath) {
  const resolved = path.extname(snapshotPath) ? snapshotPath : path.join(snapshotPath, "snapshot.json");
  const payload = await fs.readFile(resolved, "utf-8");
  return JSON.parse(payload);
}

async function hydrateSnapshotFromAssets(entry, manifestDir = process.cwd()) {
  if (entry.snapshotPath) {
    return loadSnapshot(path.isAbsolute(entry.snapshotPath) ? entry.snapshotPath : path.join(manifestDir, entry.snapshotPath));
  }
  const htmlPath = path.isAbsolute(entry.htmlPath) ? entry.htmlPath : path.join(manifestDir, entry.htmlPath);
  const html = await fs.readFile(htmlPath, "utf-8");
  const screenshotPath = entry.screenshotPath
    ? path.isAbsolute(entry.screenshotPath)
      ? entry.screenshotPath
      : path.join(manifestDir, entry.screenshotPath)
    : null;
  return hydrateSnapshot({
    capturedAt: entry.capturedAt || new Date().toISOString(),
    html,
    id: entry.sampleId || createSnapshotId("manifest"),
    renderError: entry.renderError || null,
    screenshotPath,
    sourceType: entry.sourceType || "dataset",
    url: entry.url
  });
}

module.exports = {
  ARTIFACT_ROOT,
  createSnapshotFromHtml,
  createSnapshotFromRemoteUrl,
  hydrateSnapshotFromAssets,
  loadSnapshot,
  toStoredSnapshotRef
};
