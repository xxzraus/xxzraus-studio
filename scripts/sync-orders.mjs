import fs from "node:fs";
import {
  need,
  readJson,
  writeJson,
  encryptData,
  decryptData,
  loadCredential,
  fetchOrders,
  normalizeOrders,
} from "./lib.mjs";

const config = readJson("orders-config.json");
if (!config || !config.namespace || !config.id) {
  throw new Error("orders-config.json is missing namespace/id");
}

const passphrase = need("ADMIN_PASSPHRASE");
const credential = await loadCredential(passphrase, process.env.BP_OWNER_TOKEN || "");
if (!credential.ownerToken) throw new Error("Missing BrewPage owner credential");
const token = credential.ownerToken;
const items = await fetchOrders(config, token);

let previous = { manageUrl: "", updatedAt: "" };
let stored = null;
if (fs.existsSync("orders-encrypted.json")) {
  stored = readJson("orders-encrypted.json");
  try {
    previous = await decryptData(stored, passphrase);
  } catch {
    /* the file will be replaced with a fresh encrypted payload */
  }
}

const orders = normalizeOrders(items);
const previousOrders = Array.isArray(previous.orders) ? previous.orders : [];
const dataChanged = JSON.stringify(orders) !== JSON.stringify(previousOrders);
const needsKdfUpgrade = !!stored && stored.v !== 2;

if (!dataChanged && previous.updatedAt && !needsKdfUpgrade) {
  console.log("No order changes.");
  process.exit(0);
}

if (needsKdfUpgrade) console.log("Upgrading orders-encrypted.json to v2 (PBKDF2).");

const payload = {
  updatedAt: new Date().toISOString(),
  manageUrl: previous.manageUrl || "",
  orders,
};

const encrypted = await encryptData(payload, passphrase);
writeJson("orders-encrypted.json", encrypted);
console.log(`Synced ${orders.length} order(s).`);
