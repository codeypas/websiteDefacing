const { spawn } = require("child_process");
const path = require("path");

const python = process.env.PYTHON_PATH || "python3";

function evaluateContent(features) {
  const featurePayload = Buffer.from(JSON.stringify(features || {}), "utf-8").toString("base64");
  const scriptPath = path.join(__dirname, "detector.py");
  return new Promise((resolve, reject) => {
    const child = spawn(python, [scriptPath, "--features-base64", featurePayload], {
      env: process.env
    });
    let output = "";
    let errors = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      errors += chunk;
    });
    child.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(errors || `ML detector exit code ${code}`));
      }
      try {
        resolve(JSON.parse(output));
      } catch (error) {
        reject(error);
      }
    });
    child.on("error", reject);
  });
}

module.exports = {
  evaluateContent
};
