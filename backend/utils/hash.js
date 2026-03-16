const crypto = require("crypto");

function computeHash(content = "") {
  return crypto.createHash("sha256").update(content || "").digest("hex");
}

module.exports = { computeHash };
