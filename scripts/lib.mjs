import crypto from "node:crypto";
import fs from "node:fs";

export const BP = "https://brewpage.app";
export const STATE = { collections: { orders: {} } };

export function need(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

export function loadCredential(passphrase, fallbackToken = "") {
  if (fs.existsSync("orders-credential.json")) {
    try {
      const credential = decryptData(readJson("orders-credential.json"), passphrase);
      if (credential && credential.ownerToken) return credential;
    } catch {
      /* fall back to the GitHub secret */
    }
  }
  return { ownerToken: fallbackToken, manageUrl: "" };
}

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

export function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}

export function encryptData(value, passphrase) {
  const key = crypto.createHash("sha256").update(passphrase, "utf8").digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return {
    v: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: encrypted.toString("base64"),
  };
}

export function decryptData(payload, passphrase) {
  const key = crypto.createHash("sha256").update(passphrase, "utf8").digest();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(payload.iv, "base64"));
  decipher.setAuthTag(Buffer.from(payload.tag, "base64"));
  return JSON.parse(
    Buffer.concat([
      decipher.update(Buffer.from(payload.data, "base64")),
      decipher.final(),
    ]).toString("utf8")
  );
}

async function bpFetch(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "User-Agent": "xxzraus-studio/1.0",
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`${response.status} ${response.statusText}: ${text.slice(0, 500)}`);
  }
  return response;
}

export async function fetchOrders(config, token) {
  const items = [];
  let cursor = null;
  do {
    const url = new URL(`${BP}/api/${config.namespace}/${config.id}/state/orders`);
    url.searchParams.set("limit", "500");
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = await bpFetch(url, {
      headers: { "X-Owner-Token": token },
    });
    const page = await response.json();
    items.push(...(page.items || []));
    cursor = page.next || null;
  } while (cursor);
  return items;
}

export function normalizeOrders(items) {
  return items
    .map((item) => {
      const value = item.value && typeof item.value === "object" ? item.value : {};
      return {
        ...value,
        key: item.key,
        docId: item.id,
        receivedAt: item.createdAt,
        createdAt: value.clientTime || item.createdAt,
      };
    })
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export async function createPage(html, token, uniqueMarker) {
  const content = html.replace("</body>", `<!-- cycle: ${uniqueMarker} -->\n</body>`);
  const response = await bpFetch(`${BP}/api/html?ttl=30`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Owner-Token": token,
    },
    body: JSON.stringify({
      content,
      state: STATE,
      filename: "order.html",
    }),
  });
  return response.json();
}

export async function copyEntry(created, entry, token) {
  const response = await bpFetch(
    `${BP}/api/${created.namespace}/${created.id}/state/orders/${encodeURIComponent(entry.key)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Owner-Token": token,
      },
      body: JSON.stringify(entry.value && typeof entry.value === "object" ? entry.value : { value: entry.value }),
    }
  );
  return response.json().catch(() => ({}));
}

export async function deletePage(config, token) {
  try {
    await bpFetch(`${BP}/api/html/${config.namespace}/${config.id}`, {
      method: "DELETE",
      headers: { "X-Owner-Token": token },
    });
  } catch {
    /* old page may already be gone; its TTL will clean it up */
  }
}
