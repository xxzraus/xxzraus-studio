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
const credential = loadCredential(passphrase, process.env.BP_OWNER_TOKEN || "");
if (!credential.ownerToken) throw new Error("Missing BrewPage owner credential");
const token = credential.ownerToken;
const items = await fetchOrders(config, token);

let previous = { manageUrl: "", updatedAt: "" };
if (fs.existsSync("orders-encrypted.json")) {
  try {
    previous = decryptData(readJson("orders-encrypted.json"), passphrase);
  } catch {
    /* the file will be replaced with a fresh encrypted payload */
  }
}

const orders = normalizeOrders(items);
const previousOrders = Array.isArray(previous.orders) ? previous.orders : [];
const dataChanged = JSON.stringify(orders) !== JSON.stringify(previousOrders);

if (!dataChanged && previous.updatedAt) {
  console.log("No order changes.");
  process.exit(0);
}

const payload = {
  updatedAt: new Date().toISOString(),
  manageUrl: previous.manageUrl || "",
  orders,
};

const encrypted = encryptData(payload, passphrase);
writeJson("orders-encrypted.json", encrypted);
console.log(`Synced ${orders.length} order(s).`);
