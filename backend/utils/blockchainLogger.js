const crypto = require("crypto");

function blockchainLogger(hashValue) {
  const transactionId = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString("hex");
  return {
    transactionId,
    timestamp: new Date().toISOString(),
    hashValue
  };
}

module.exports = { blockchainLogger };
