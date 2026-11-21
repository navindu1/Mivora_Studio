const fs = require("fs");
const path = require("path");

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "..", "data"));
const STATE_FILE = path.join(DATA_DIR, "state.json");

fs.mkdirSync(DATA_DIR, { recursive: true });

function readState() {
  if (!fs.existsSync(STATE_FILE)) return null;
  const raw = fs.readFileSync(STATE_FILE, "utf8");
  return JSON.parse(raw);
}

function writeState(data) {
  const json = JSON.stringify(data, null, 2);

  // Create daily backup if state already exists
  if (fs.existsSync(STATE_FILE)) {
    const today = new Date().toISOString().slice(0, 10);
    const backupFile = path.join(DATA_DIR, `backup-${today}.json`);
    fs.copyFileSync(STATE_FILE, backupFile);
  }

  // Atomic write to prevent data corruption
  const tempFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tempFile, json, "utf8");
  fs.renameSync(tempFile, STATE_FILE);
}

function listBackups() {
  return fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.startsWith("backup-") && f.endsWith(".json"))
    .sort()
    .reverse();
}

module.exports = { readState, writeState, listBackups };