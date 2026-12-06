import fs from "node:fs";
import {
  need,
  readJson,
  writeJson,
  encryptData,
  loadCredential,
  fetchOrders,
  normalizeOrders,
  createPage,
  copyEntry,
  deletePage,
} from "./lib.mjs";

const config = readJson("orders-config.json");
if (!config || !config.namespace || !config.id) {
  throw new Error("orders-config.json is missing namespace/id");
}

const passphrase = need("ADMIN_PASSPHRASE");
const credential = await loadCredential(passphrase, process.env.BP_OWNER_TOKEN || "");
if (!credential.ownerToken) throw new Error("Missing BrewPage owner credential");
const token = credential.ownerToken;
const html = fs.readFileSync("order-page.html", "utf8");
const oldOrders = await fetchOrders(config, token);
const marker = new Date().toISOString();

console.log(`Migrating ${oldOrders.length} order(s) to a fresh 30-day page…`);

const created = await createPage(html, token, marker);
if (!created || !created.namespace || !created.id || !created.link) {
  throw new Error("BrewPage did not return a publication");
}

for (const entry of oldOrders) {
  await copyEntry(created, entry, token);
}

await deletePage(config, token);

const fresh = await fetchOrders(created, token);
const payload = {
  updatedAt: new Date().toISOString(),
  manageUrl: created.manageUrl || "",
  orders: normalizeOrders(fresh),
};

writeJson("orders-config.json", {
  namespace: created.namespace,
  id: created.id,
  link: created.link,
  updatedAt: marker,
});
writeJson("orders-encrypted.json", await encryptData(payload, passphrase));
writeJson(
  "orders-credential.json",
  await encryptData({ ownerToken: created.ownerToken || token, manageUrl: created.manageUrl || "" }, passphrase)
);

console.log(
  JSON.stringify({
    namespace: created.namespace,
    id: created.id,
    link: created.link,
    orders: payload.orders.length,
    expiresAt: created.expiresAt,
  })
);
