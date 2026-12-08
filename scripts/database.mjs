#!/usr/bin/env node
// The owner console's secrets in MongoDB, for start.sh and update.sh (#284).
// #291 adds the other database steps of the deployment here.
//
//   node scripts/database.mjs check-secrets    exit 1 when OMNIFM_TOKEN_KEY does not open the sealed secrets
//   node scripts/database.mjs encrypt-secrets  seals owner_config's plain secrets (src/lib/stored-secrets.js)
//   node scripts/database.mjs decrypt-secrets  stores them in plain text again, for a rollback to a version before #284
//   node scripts/database.mjs rotate-key       a new OMNIFM_TOKEN_KEY, everything sealed again with it
//
// MONGO_URL, DB_NAME and OMNIFM_TOKEN_KEY come from the environment or
// backend/.env; --env-file <path> names another file.
import { randomBytes } from "node:crypto";
import path from "node:path";
import { MongoClient } from "mongodb";
import { BACKEND_ENV_FILE, loadBackendEnv, mongoTarget, readEnvFile, updateEnvFile } from "../src/entrypoints/owner-env.mjs";
import {
  checkStoredSecrets, decryptStoredSecrets, encryptStoredSecrets, resealLinkedRoleTokens,
} from "../src/lib/stored-secrets.js";
import { parseTokenKey, tokenKeyFrom, tokenKeysFrom } from "../src/lib/token-crypto.js";

async function ping(url) {
  const client = new MongoClient(url, { serverSelectionTimeoutMS: 1500 });
  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    return client;
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
}

async function withDatabase(url, dbName, work) {
  const client = await ping(url);
  try {
    return await work(client.db(dbName));
  } finally {
    await client.close();
  }
}

/** Before the switch: a key that does not fit stops the deployment while the running version stays. */
async function checkSecrets(db) {
  const report = await checkStoredSecrets(db);
  if (!tokenKeyFrom() && (report.plain.length || report.unopenable.length)) {
    console.error("OMNIFM_TOKEN_KEY fehlt in backend/.env oder ist ungültig (32 Byte als Hex oder Base64).");
    return false;
  }
  if (report.unopenable.length) {
    console.error(`OMNIFM_TOKEN_KEY in backend/.env öffnet diese Geheimnisse in MongoDB nicht: ${report.unopenable.join(", ")}.`);
    console.error("Wurde der Schlüssel geändert? Den bisherigen Wert wieder eintragen (Kopie: .update-backups/).");
    return false;
  }
  return true;
}

/**
 * A new key: first written next to the old one (OMNIFM_TOKEN_KEY_PREVIOUS),
 * then everything sealed again, then the old one removed. An interrupted run
 * leaves both keys, and the next run finishes with the same new key.
 */
async function rotateKey(db, envFile) {
  const fileValues = readEnvFile(envFile);
  const current = parseTokenKey(fileValues.OMNIFM_TOKEN_KEY);
  const previous = parseTokenKey(fileValues.OMNIFM_TOKEN_KEY_PREVIOUS);
  if (!current) throw new Error(`OMNIFM_TOKEN_KEY fehlt in ${envFile}; ./start.sh legt einen an, dann ist kein Wechsel nötig.`);
  // Before anything is written: with a key that does not open the secrets, the
  // new file would leave OmniFM unable to start (check-secrets in start.sh).
  const { unopenable } = await checkStoredSecrets(db, [current, previous].filter(Boolean));
  if (unopenable.length) {
    throw new Error(`OMNIFM_TOKEN_KEY in ${envFile} öffnet diese Geheimnisse nicht: ${unopenable.join(", ")}. Kein Wechsel, nichts geändert.`);
  }
  let key = current;
  if (!previous) {
    key = randomBytes(32);
    updateEnvFile(envFile, { OMNIFM_TOKEN_KEY_PREVIOUS: current.toString("hex"), OMNIFM_TOKEN_KEY: key.toString("hex") });
  }
  const keys = [key, previous || current];
  const secrets = await encryptStoredSecrets(db, { key, keys });
  const accounts = await resealLinkedRoleTokens(db, { key, keys });
  updateEnvFile(envFile, { OMNIFM_TOKEN_KEY_PREVIOUS: null });
  console.log(`Neuer Schlüssel aktiv: ${secrets} Geheimnisse und ${accounts} Linked-Roles-Konten neu verschlüsselt.`);
}

const args = process.argv.slice(2);
const envFileIndex = args.indexOf("--env-file");
const envFile = envFileIndex >= 0 ? path.resolve(args.splice(envFileIndex, 2)[1] || "") : BACKEND_ENV_FILE;
const backendEnv = loadBackendEnv(process.env, envFile);
const { url, dbName } = mongoTarget(process.env, backendEnv);
const [command] = args;
try {
  if (command === "check-secrets") {
    if (!await withDatabase(url, dbName, (db) => checkSecrets(db))) process.exit(1);
  } else if (command === "encrypt-secrets") {
    const sealed = await withDatabase(url, dbName, (db) => encryptStoredSecrets(db, { key: tokenKeyFrom(), keys: tokenKeysFrom() }));
    if (sealed) console.log(`Geheimnisse verschlüsselt: ${sealed}.`);
  } else if (command === "decrypt-secrets") {
    const opened = await withDatabase(url, dbName, (db) => decryptStoredSecrets(db));
    if (opened) console.log(`Geheimnisse wieder im Klartext gespeichert: ${opened}.`);
  } else if (command === "rotate-key") {
    await withDatabase(url, dbName, (db) => rotateKey(db, envFile));
  } else {
    console.error("Nutzung: node scripts/database.mjs [--env-file <Datei>] check-secrets | encrypt-secrets | decrypt-secrets | rotate-key");
    process.exit(2);
  }
} catch (error) {
  console.error(error?.name === "MongoServerSelectionError" ? `MongoDB nicht erreichbar: ${error.message}` : error.message);
  process.exit(1);
}
