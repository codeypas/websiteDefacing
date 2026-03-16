const { spawn } = require("child_process");
const path = require("path");

const python = process.env.PYTHON_PATH || "python3";

function evaluateContent(html) {
  const htmlBase64 = Buffer.from(html, "utf-8").toString("base64");
  const scriptPath = path.join(__dirname, "detector.py");
  return new Promise((resolve, reject) => {
    const child = spawn(python, [scriptPath, "--html-base64", htmlBase64, "--threshold", "0.5"], {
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
