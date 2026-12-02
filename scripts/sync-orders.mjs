import fs from "node:fs";
import {
  need,
  readJson,
  writeJson,
  encryptData,
  decryptData,
  fetchOrders,
  normalizeOrders,
} from "./lib.mjs";

const config = readJson("orders-config.json");
if (!config || !config.namespace || !config.id) {
  throw new Error("orders-config.json is missing namespace/id");
}

const token = need("BP_OWNER_TOKEN");
const passphrase = need("ADMIN_PASSPHRASE");
const items = await fetchOrders(config, token);

let previous = { manageUrl: "", updatedAt: "" };
if (fs.existsSync("orders-encrypted.json")) {
  try {
    previous = decryptData(readJson("orders-encrypted.json"), passphrase);
  } catch {
    /* the file will be replaced with a fresh encrypted payload */
  }
}

const payload = {
  updatedAt: new Date().toISOString(),
  manageUrl: previous.manageUrl || "",
  orders: normalizeOrders(items),
};

const encrypted = encryptData(payload, passphrase);
const next = JSON.stringify(encrypted, null, 2) + "\n";
const current = fs.existsSync("orders-encrypted.json")
  ? fs.readFileSync("orders-encrypted.json", "utf8")
  : "";

if (current !== next) {
  writeJson("orders-encrypted.json", encrypted);
  console.log(`Synced ${payload.orders.length} order(s).`);
} else {
  console.log("No order changes.");
}
