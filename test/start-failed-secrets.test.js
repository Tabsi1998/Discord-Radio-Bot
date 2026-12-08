import test from "node:test";
import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// #284: the first update to the encryption runs the old update.sh (git pull
// replaces the file, bash keeps reading the old one), which records no way
// back when the start fails. start.sh itself then opens the secrets it sealed.
// The test runs start.sh's own cleanup and sealing code with stand-ins.

const execFile = promisify(execFileCallback);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bash = process.env.OMNIFM_TEST_BASH || (process.platform === "win32" ? "C:\\Program Files\\Git\\bin\\bash.exe" : "bash");

function slice(text, from, to) {
  const start = text.indexOf(from);
  const end = text.indexOf(to, start);
  assert.ok(start >= 0 && end > start, `start.sh has ${JSON.stringify(from)} … ${JSON.stringify(to)}`);
  return text.slice(start, end);
}

async function startScript() {
  const startSh = await fs.readFile(path.join(repoRoot, "start.sh"), "utf8");
  const head = slice(startSh, "DEPLOY_STARTED=0", "\n# --- sudo");
  const seal = slice(startSh, "# #284: plain secrets of the owner console", "\nport_is_open() {");
  return { head, seal };
}

// sealOutput: what the stand-in encrypt-secrets prints; ending: how the rest of the start ends.
async function runStart(t, { sealOutput, ending }) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "omnifm-start-secrets-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.mkdir(path.join(root, "scripts"));
  await fs.writeFile(path.join(root, "stop.sh"), "#!/usr/bin/env bash\necho stopped >> start.log\n", { mode: 0o755 });
  await fs.writeFile(path.join(root, "scripts", "database.mjs"), "import fs from \"node:fs\";\n"
    + "const [command] = process.argv.slice(2);\nfs.appendFileSync(\"database.log\", `${command}\\n`);\n"
    + `if (command === "encrypt-secrets" && ${JSON.stringify(sealOutput)}) console.log(${JSON.stringify(sealOutput)});\n`);
  const { head, seal } = await startScript();
  const script = path.join(root, "start-under-test.sh");
  await fs.writeFile(script, ["set -euo pipefail", `ROOT=${JSON.stringify(root)}`, "PUBLIC_BACKEND=node", head,
    "DEPLOY_STARTED=1", seal, ending, ""].join("\n"));
  const env = { ...process.env, PATH: `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH || ""}` };
  const read = (file) => fs.readFile(path.join(root, file), "utf8").catch(() => "");
  try {
    const result = await execFile(bash, [script], { cwd: root, env, timeout: 30_000 });
    return { code: 0, ...result, database: await read("database.log"), stopped: await read("start.log") };
  } catch (error) {
    return { code: error.code, stderr: error.stderr, database: await read("database.log"), stopped: await read("start.log") };
  }
}

test("a start that sealed plain secrets and then fails opens them again and names the way back", async (t) => {
  const result = await runStart(t, { sealOutput: "Geheimnisse verschlüsselt: 2.", ending: 'die "API antwortet nicht."' });
  assert.notEqual(result.code, 0);
  assert.equal(result.database, "encrypt-secrets\ndecrypt-secrets\n");
  assert.equal(result.stopped, "stopped\n");
  assert.match(result.stderr, /git reset --hard ORIG_HEAD && \.\/start\.sh/);
});

test("a failed start leaves secrets that were sealed before it as they are", async (t) => {
  const result = await runStart(t, { sealOutput: "", ending: 'die "API antwortet nicht."' });
  assert.notEqual(result.code, 0);
  assert.equal(result.database, "encrypt-secrets\n", "nothing sealed in this run, nothing opened");
});

test("a start that succeeds keeps the secrets sealed", async (t) => {
  const result = await runStart(t, { sealOutput: "Geheimnisse verschlüsselt: 2.", ending: "trap - EXIT" });
  assert.equal(result.code, 0, result.stderr);
  assert.equal(result.database, "encrypt-secrets\n");
});
