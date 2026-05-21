const BROWSER_EXECUTABLE_CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
];

const SUSPICIOUS_HTML_KEYWORDS = [
  "javascript:",
  "document.cookie",
  "fetch(",
  "xmlhttprequest",
  "fromcharcode",
  "eval(",
  "<script",
  "<iframe",
  "onerror",
  "onclick",
  "window.location",
  "location.href",
  "http-equiv=\"refresh\"",
  "meta refresh",
  "base64,",
  "drop table",
  "union select"
];

const BANNER_KEYWORDS = [
  "hacked by",
  "owned by",
  "defaced by",
  "security breach",
  "pwned",
  "anonymous",
  "breached",
  "cyber army",
  "attacked by"
];

const PHISHING_KEYWORDS = [
  "verify your account",
  "confirm your password",
  "credit card",
  "bank account",
  "login now",
  "sign in now",
  "urgent action",
  "password reset",
  "security check",
  "payment details"
];

const REDIRECT_PATTERNS = [
  /window\.location/gi,
  /location\.href/gi,
  /location\.replace/gi,
  /http-equiv=["']refresh["']/gi,
  /url\s*=/gi
];

const VERDICTS = ["safe", "suspicious", "defaced"];
const ATTACK_FAMILIES = [
  "clean",
  "banner_message",
  "script_injection",
  "redirect/phishing",
  "content_replacement"
];

module.exports = {
  ATTACK_FAMILIES,
  BANNER_KEYWORDS,
  BROWSER_EXECUTABLE_CANDIDATES,
  PHISHING_KEYWORDS,
  REDIRECT_PATTERNS,
  SUSPICIOUS_HTML_KEYWORDS,
  VERDICTS
};
