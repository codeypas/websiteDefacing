const path = require("path");
const zlib = require("zlib");

const cheerio = require("cheerio");

const featureSchema = require("../feature_schema.json");
const { computeHash } = require("../../utils/hash");
const {
  BANNER_KEYWORDS,
  PHISHING_KEYWORDS,
  REDIRECT_PATTERNS,
  SUSPICIOUS_HTML_KEYWORDS
} = require("./constants");

let Jimp = null;
let intToRGBA = null;

try {
  const jimpModule = require("jimp");
  Jimp = jimpModule.Jimp || jimpModule;
  intToRGBA = jimpModule.intToRGBA;
} catch (error) {
  Jimp = null;
  intToRGBA = null;
}

function normalizeText(input = "") {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s:/._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(input = "") {
  return normalizeText(input)
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function uniqueTokens(input = "") {
  return Array.from(new Set(tokenize(input)));
}

function countPhraseHits(input = "", phrases = []) {
  const lower = input.toLowerCase();
  return phrases.reduce((total, phrase) => total + (lower.match(new RegExp(escapeRegExp(phrase), "g")) || []).length, 0);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function computeEntropy(input = "") {
  if (!input) {
    return 0;
  }
  const counts = new Map();
  for (const character of input) {
    counts.set(character, (counts.get(character) || 0) + 1);
  }
  let entropy = 0;
  for (const count of counts.values()) {
    const probability = count / input.length;
    entropy -= probability * Math.log2(probability);
  }
  return entropy;
}

function gzipRatio(input = "") {
  if (!input) {
    return 0;
  }
  const compressed = zlib.gzipSync(input);
  return compressed.length / Math.max(Buffer.byteLength(input), 1);
}

function getHost(url) {
  try {
    return new URL(url).host;
  } catch (error) {
    return null;
  }
}

function isExternalReference(value, host) {
  if (!value || !host) {
    return false;
  }
  try {
    const target = new URL(value, `https://${host}`);
    return target.host !== host;
  } catch (error) {
    return false;
  }
}

function collectHtmlStats({ html, url, renderError = null, fetchError = null }) {
  const $ = cheerio.load(html || "");
  const rawText = $.root().text();
  const normalizedText = normalizeText(rawText);
  const htmlTokens = uniqueTokens((html || "").replace(/<[^>]*>/g, " "));
  const textTokens = uniqueTokens(normalizedText);
  const host = getHost(url);
  let inlineHandlerCount = 0;
  let hiddenElementCount = 0;
  let hiddenLinkCount = 0;
  let externalLinkCount = 0;
  let externalFormActionCount = 0;

  $("*").each((index, element) => {
    const attribs = element.attribs || {};
    const tagName = element.tagName || element.name || "";
    const style = (attribs.style || "").toLowerCase();
    const hidden =
      attribs.hidden !== undefined ||
      style.includes("display:none") ||
      style.includes("visibility:hidden") ||
      style.includes("opacity:0");
    if (hidden) {
      hiddenElementCount += 1;
      if (tagName === "a") {
        hiddenLinkCount += 1;
      }
    }
    for (const name of Object.keys(attribs)) {
      if (name.toLowerCase().startsWith("on")) {
        inlineHandlerCount += 1;
      }
    }
    if (tagName === "a" && isExternalReference(attribs.href, host)) {
      externalLinkCount += 1;
    }
    if (tagName === "form" && isExternalReference(attribs.action, host)) {
      externalFormActionCount += 1;
    }
  });

  const lowerHtml = (html || "").toLowerCase();
  const title = $("title").first().text().trim();
  const redirectIndicatorCount = REDIRECT_PATTERNS.reduce(
    (total, pattern) => total + (lowerHtml.match(pattern) || []).length,
    0
  );

  return {
    compressionRatio: gzipRatio(html),
    entropyScore: computeEntropy(normalizedText || lowerHtml),
    externalFormActionCount,
    externalLinkCount,
    fetchError: fetchError ? 1 : 0,
    formCount: $("form").length,
    hiddenElementCount,
    hiddenLinkCount,
    htmlLength: Buffer.byteLength(html || ""),
    htmlTokens,
    iframeCount: $("iframe").length,
    inlineHandlerCount,
    normalizedText,
    phishingKeywordHits: countPhraseHits(normalizedText, PHISHING_KEYWORDS),
    redirectIndicatorCount,
    renderError: renderError ? 1 : 0,
    scriptCount: $("script").length,
    suspiciousKeywordHits: countPhraseHits(lowerHtml, SUSPICIOUS_HTML_KEYWORDS),
    textLength: normalizedText.length,
    textTokens,
    title,
    wordCount: textTokens.length,
    bannerKeywordHits: countPhraseHits(normalizedText, BANNER_KEYWORDS)
  };
}

function clamp(value, min = 0, max = 1) {
  return Math.min(Math.max(value, min), max);
}

function jaccardSimilarity(leftTokens = [], rightTokens = []) {
  const left = new Set(leftTokens);
  const right = new Set(rightTokens);
  if (!left.size && !right.size) {
    return 1;
  }
  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) {
      intersection += 1;
    }
  }
  const union = new Set([...left, ...right]).size;
  return union === 0 ? 1 : intersection / union;
}

function hammingDistanceRatio(left = "", right = "") {
  if (!left || !right || left.length !== right.length) {
    return 0;
  }
  let distance = 0;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      distance += 1;
    }
  }
  return distance / left.length;
}

function toAbsolutePath(filePath) {
  if (!filePath) {
    return null;
  }
  return path.isAbsolute(filePath) ? filePath : path.resolve(filePath);
}

async function summarizeImage(imagePath) {
  if (!Jimp || !imagePath) {
    return null;
  }
  const absolutePath = toAbsolutePath(imagePath);
  const image = await Jimp.read(absolutePath);
  const colorSample = image.clone().resize({ w: 32, h: 32 });
  const hashSample = image.clone().resize({ w: 16, h: 16 }).greyscale();
  let red = 0;
  let green = 0;
  let blue = 0;
  let brightness = 0;
  const luminance = [];

  for (let y = 0; y < 32; y += 1) {
    for (let x = 0; x < 32; x += 1) {
      const rgba = intToRGBA(colorSample.getPixelColor(x, y));
      red += rgba.r;
      green += rgba.g;
      blue += rgba.b;
      brightness += (rgba.r + rgba.g + rgba.b) / 3;
    }
  }

  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const rgba = intToRGBA(hashSample.getPixelColor(x, y));
      luminance.push(rgba.r);
    }
  }

  const averageLuminance = luminance.reduce((sum, value) => sum + value, 0) / Math.max(luminance.length, 1);
  const screenshotHash = luminance.map((value) => (value >= averageLuminance ? "1" : "0")).join("");
  const totalPixels = 32 * 32;

  return {
    brightness: brightness / totalPixels,
    dominantColor: {
      b: blue / totalPixels,
      g: green / totalPixels,
      r: red / totalPixels
    },
    screenshotHash
  };
}

async function compareScreenshots(baselinePath, currentPath) {
  if (!Jimp || !baselinePath || !currentPath) {
    return {
      brightnessShift: 0,
      changedPixelRatio: 0,
      dominantColorShift: 0,
      screenshotHashDistance: 0,
      screenshotMissing: 1,
      screenshotSummary: null,
      visualDistance: 0
    };
  }

  const baseline = await Jimp.read(toAbsolutePath(baselinePath));
  const current = await Jimp.read(toAbsolutePath(currentPath));
  const baselineSummary = await summarizeImage(baselinePath);
  const currentSummary = await summarizeImage(currentPath);
  const baselineSample = baseline.clone().resize({ w: 128, h: 128 });
  const currentSample = current.clone().resize({ w: 128, h: 128 });
  let totalDifference = 0;
  let changedPixels = 0;
  const totalPixels = 128 * 128;

  for (let y = 0; y < 128; y += 1) {
    for (let x = 0; x < 128; x += 1) {
      const left = intToRGBA(baselineSample.getPixelColor(x, y));
      const right = intToRGBA(currentSample.getPixelColor(x, y));
      const delta =
        Math.abs(left.r - right.r) + Math.abs(left.g - right.g) + Math.abs(left.b - right.b);
      totalDifference += delta;
      if (delta / 3 > 35) {
        changedPixels += 1;
      }
    }
  }

  const dominantColorShift =
    Math.sqrt(
      (baselineSummary.dominantColor.r - currentSummary.dominantColor.r) ** 2 +
        (baselineSummary.dominantColor.g - currentSummary.dominantColor.g) ** 2 +
        (baselineSummary.dominantColor.b - currentSummary.dominantColor.b) ** 2
    ) / Math.sqrt(255 ** 2 * 3);

  return {
    brightnessShift: Math.abs(baselineSummary.brightness - currentSummary.brightness) / 255,
    changedPixelRatio: changedPixels / totalPixels,
    dominantColorShift,
    screenshotHashDistance: hammingDistanceRatio(baselineSummary.screenshotHash, currentSummary.screenshotHash),
    screenshotMissing: 0,
    screenshotSummary: currentSummary,
    visualDistance: totalDifference / (totalPixels * 255 * 3)
  };
}

async function hydrateSnapshot({ capturedAt, fetchError = null, html, id, renderError = null, screenshotPath = null, sourceType, url }) {
  const stats = collectHtmlStats({ html, url, renderError, fetchError });
  const imageSummary = await summarizeImage(screenshotPath);
  return {
    artifactVersion: 2,
    capturedAt,
    dom: {
      externalFormActionCount: stats.externalFormActionCount,
      externalLinkCount: stats.externalLinkCount,
      formCount: stats.formCount,
      hiddenElementCount: stats.hiddenElementCount,
      hiddenLinkCount: stats.hiddenLinkCount,
      iframeCount: stats.iframeCount,
      inlineHandlerCount: stats.inlineHandlerCount,
      redirectIndicatorCount: stats.redirectIndicatorCount,
      scriptCount: stats.scriptCount
    },
    fetchError: Boolean(fetchError),
    hash: computeHash(html),
    html,
    htmlLength: stats.htmlLength,
    htmlTokens: stats.htmlTokens,
    id,
    normalizedText: stats.normalizedText,
    screenshotPath,
    screenshotSummary: imageSummary,
    sourceType,
    stats: {
      bannerKeywordHits: stats.bannerKeywordHits,
      compressionRatio: stats.compressionRatio,
      entropyScore: stats.entropyScore,
      phishingKeywordHits: stats.phishingKeywordHits,
      suspiciousKeywordHits: stats.suspiciousKeywordHits,
      textLength: stats.textLength,
      title: stats.title,
      wordCount: stats.wordCount
    },
    textTokens: stats.textTokens,
    url,
    renderError: Boolean(renderError)
  };
}

function featureVectorFromObject(features) {
  return featureSchema.reduce((vector, key) => {
    vector[key] = Number(features[key] || 0);
    return vector;
  }, {});
}

function scoreHeuristically(features) {
  const reasons = [];
  const familyScores = {
    clean: 0,
    banner_message: 0,
    content_replacement: 0,
    "redirect/phishing": 0,
    script_injection: 0
  };
  let score = 0;

  const addReason = (condition, weight, label, family) => {
    if (!condition) {
      return;
    }
    score += weight;
    reasons.push({ label, weight });
    familyScores[family] += weight;
  };

  addReason(features.hash_changed > 0, 0.08, "Hash drift detected", "content_replacement");
  addReason(features.changed_pixel_ratio > 0.22, Math.min(0.26, features.changed_pixel_ratio * 0.7), "Large visual change", "banner_message");
  addReason(features.visual_distance > 0.14, Math.min(0.22, features.visual_distance * 0.8), "Visual layout changed", "content_replacement");
  addReason(features.text_similarity < 0.6, Math.min(0.2, (0.6 - features.text_similarity) * 0.5), "Visible text no longer matches baseline", "content_replacement");
  addReason(features.banner_keyword_hits > 0, Math.min(0.22, features.banner_keyword_hits * 0.08), "Banner-style takeover language detected", "banner_message");
  addReason(features.suspicious_keyword_growth > 0, Math.min(0.15, features.suspicious_keyword_growth * 0.03), "Suspicious HTML keywords increased", "script_injection");
  addReason(features.script_delta > 0, Math.min(0.15, features.script_delta * 0.05), "New script tags appeared", "script_injection");
  addReason(features.iframe_delta > 0, Math.min(0.18, features.iframe_delta * 0.08), "New iframe content appeared", "script_injection");
  addReason(features.inline_handler_delta > 0, Math.min(0.12, features.inline_handler_delta * 0.04), "Inline event handlers increased", "script_injection");
  addReason(features.redirect_indicator_count > 0, Math.min(0.2, features.redirect_indicator_count * 0.07), "Redirect behavior appeared", "redirect/phishing");
  addReason(features.phishing_keyword_hits > 0, Math.min(0.22, features.phishing_keyword_hits * 0.06), "Credential-harvesting language detected", "redirect/phishing");
  addReason(features.external_form_action_delta > 0, Math.min(0.18, features.external_form_action_delta * 0.08), "Forms now submit to a different host", "redirect/phishing");
  addReason(features.hidden_link_delta > 0, Math.min(0.12, features.hidden_link_delta * 0.05), "Hidden links increased", "redirect/phishing");

  score = clamp(score);
  let verdict = "safe";
  if (score >= 0.72) {
    verdict = "defaced";
  } else if (score >= 0.42) {
    verdict = "suspicious";
  }

  const attackFamily =
    verdict === "safe"
      ? "clean"
      : Object.entries(familyScores).sort((left, right) => right[1] - left[1])[0]?.[0] || "clean";

  return {
    attackFamily,
    confidence: score,
    reasons: reasons.sort((left, right) => right.weight - left.weight),
    score,
    verdict
  };
}

function buildSignals(features, heuristic) {
  return {
    bannerKeywordHits: features.banner_keyword_hits,
    changedPixelRatio: features.changed_pixel_ratio,
    dominantColorShift: features.dominant_color_shift,
    hashChanged: Boolean(features.hash_changed),
    htmlSimilarity: features.html_similarity,
    iframeDelta: features.iframe_delta,
    phishingKeywordHits: features.phishing_keyword_hits,
    redirectIndicatorCount: features.redirect_indicator_count,
    scriptDelta: features.script_delta,
    screenshotMissing: Boolean(features.screenshot_missing),
    suspiciousKeywordGrowth: features.suspicious_keyword_growth,
    textSimilarity: features.text_similarity,
    topSignals: heuristic.reasons.slice(0, 5).map((reason) => reason.label),
    visualDistance: features.visual_distance
  };
}

async function buildComparisonFeatures({ baselineSnapshot, currentSnapshot, repeatedAlertCount = 0 }) {
  const visual = await compareScreenshots(baselineSnapshot.screenshotPath, currentSnapshot.screenshotPath);
  const features = featureVectorFromObject({
    baseline_age_hours:
      Math.max(new Date(currentSnapshot.capturedAt).getTime() - new Date(baselineSnapshot.capturedAt).getTime(), 0) /
      (1000 * 60 * 60),
    banner_keyword_hits: currentSnapshot.stats.bannerKeywordHits,
    brightness_shift: visual.brightnessShift,
    changed_pixel_ratio: visual.changedPixelRatio,
    compression_ratio_delta: Math.abs(currentSnapshot.stats.compressionRatio - baselineSnapshot.stats.compressionRatio),
    dominant_color_shift: visual.dominantColorShift,
    entropy_delta: Math.abs(currentSnapshot.stats.entropyScore - baselineSnapshot.stats.entropyScore),
    external_form_action_delta: Math.max(
      0,
      currentSnapshot.dom.externalFormActionCount - baselineSnapshot.dom.externalFormActionCount
    ),
    external_link_delta: Math.max(0, currentSnapshot.dom.externalLinkCount - baselineSnapshot.dom.externalLinkCount),
    fetch_error: currentSnapshot.fetchError ? 1 : 0,
    form_delta: Math.abs(currentSnapshot.dom.formCount - baselineSnapshot.dom.formCount),
    hash_changed: currentSnapshot.hash !== baselineSnapshot.hash ? 1 : 0,
    hidden_element_delta: Math.max(0, currentSnapshot.dom.hiddenElementCount - baselineSnapshot.dom.hiddenElementCount),
    hidden_link_delta: Math.max(0, currentSnapshot.dom.hiddenLinkCount - baselineSnapshot.dom.hiddenLinkCount),
    html_similarity: jaccardSimilarity(baselineSnapshot.htmlTokens, currentSnapshot.htmlTokens),
    iframe_delta: Math.max(0, currentSnapshot.dom.iframeCount - baselineSnapshot.dom.iframeCount),
    inline_handler_delta: Math.max(
      0,
      currentSnapshot.dom.inlineHandlerCount - baselineSnapshot.dom.inlineHandlerCount
    ),
    phishing_keyword_hits: currentSnapshot.stats.phishingKeywordHits,
    redirect_indicator_count: Math.max(
      0,
      currentSnapshot.dom.redirectIndicatorCount - baselineSnapshot.dom.redirectIndicatorCount
    ),
    render_error: currentSnapshot.renderError ? 1 : 0,
    repeated_alert_count: repeatedAlertCount,
    screenshot_hash_distance: visual.screenshotHashDistance,
    screenshot_missing: visual.screenshotMissing,
    script_delta: Math.max(0, currentSnapshot.dom.scriptCount - baselineSnapshot.dom.scriptCount),
    suspicious_keyword_growth: Math.max(
      0,
      currentSnapshot.stats.suspiciousKeywordHits - baselineSnapshot.stats.suspiciousKeywordHits
    ),
    text_delta_ratio:
      Math.abs(currentSnapshot.stats.textLength - baselineSnapshot.stats.textLength) /
      Math.max(baselineSnapshot.stats.textLength, 1),
    text_similarity: jaccardSimilarity(baselineSnapshot.textTokens, currentSnapshot.textTokens),
    title_changed:
      normalizeText(currentSnapshot.stats.title) !== normalizeText(baselineSnapshot.stats.title) ? 1 : 0,
    visual_distance: visual.visualDistance,
    word_count_delta_ratio:
      Math.abs(currentSnapshot.stats.wordCount - baselineSnapshot.stats.wordCount) /
      Math.max(baselineSnapshot.stats.wordCount, 1)
  });
  const heuristic = scoreHeuristically(features);

  return {
    features,
    heuristic,
    signals: buildSignals(features, heuristic)
  };
}

module.exports = {
  buildComparisonFeatures,
  collectHtmlStats,
  compareScreenshots,
  featureSchema,
  hydrateSnapshot,
  normalizeText,
  scoreHeuristically,
  summarizeImage
};
