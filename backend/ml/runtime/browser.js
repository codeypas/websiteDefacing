const fs = require("fs/promises");

const { BROWSER_EXECUTABLE_CANDIDATES } = require("./constants");

let chromium = null;

try {
  ({ chromium } = require("playwright-core"));
} catch (error) {
  chromium = null;
}

async function findBrowserExecutable() {
  const candidates = [process.env.CHROME_BIN, process.env.BROWSER_BIN, ...BROWSER_EXECUTABLE_CANDIDATES].filter(Boolean);
  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch (error) {
      continue;
    }
  }
  return null;
}

async function withBrowser(task) {
  if (!chromium) {
    throw new Error("playwright-core is not installed");
  }
  const executablePath = await findBrowserExecutable();
  if (!executablePath) {
    throw new Error("No supported Chromium browser executable was found");
  }
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"]
  });
  try {
    return await task(browser, executablePath);
  } finally {
    await browser.close();
  }
}

async function capturePageScreenshot({ url, outputPath, timeoutMs = 30000 }) {
  return withBrowser(async (browser, executablePath) => {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      userAgent: "Defacement-Research/2.0"
    });
    await page.goto(url, { waitUntil: "networkidle", timeout: timeoutMs });
    await page.screenshot({ path: outputPath, fullPage: true });
    const renderedHtml = await page.content();
    await page.close();
    return {
      browserPath: executablePath,
      renderedHtml,
      screenshotPath: outputPath
    };
  });
}

function injectBaseTag(html, baseUrl) {
  if (!baseUrl) {
    return html;
  }
  const baseTag = `<base href="${baseUrl}">`;
  if (/<base\s/i.test(html)) {
    return html;
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
  }
  return `${baseTag}${html}`;
}

async function renderHtmlScreenshot({ html, outputPath, baseUrl, timeoutMs = 30000 }) {
  return withBrowser(async (browser, executablePath) => {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      userAgent: "Defacement-Research/2.0"
    });
    await page.setContent(injectBaseTag(html, baseUrl), { waitUntil: "networkidle", timeout: timeoutMs });
    await page.screenshot({ path: outputPath, fullPage: true });
    const renderedHtml = await page.content();
    await page.close();
    return {
      browserPath: executablePath,
      renderedHtml,
      screenshotPath: outputPath
    };
  });
}

module.exports = {
  capturePageScreenshot,
  findBrowserExecutable,
  renderHtmlScreenshot
};
