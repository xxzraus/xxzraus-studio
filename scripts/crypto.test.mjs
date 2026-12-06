/*
 * Тесты шифрования заявок. Запуск из папки portfolio:
 *   node --test scripts/crypto.test.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { encryptData, decryptData } from "./lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const PASS = "correct horse battery staple 42";

// lib.mjs загружает тот же assets/js/orders-crypto.js, что и админка.
const OC = globalThis.OrdersCrypto;

function legacyEncrypt(value, password) {
  // Как шифровал старый формат v1: ключ = SHA-256(пароль), без соли.
  const key = crypto.createHash("sha256").update(password, "utf8").digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return {
    v: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: ciphertext.toString("base64"),
  };
}

const sample = {
  updatedAt: "2026-12-07T00:00:00.000Z",
  manageUrl: "https://pluck.example.brewpage.app/manage",
  orders: [{ id: "1", name: "Иван", contact: "+7 999 000-00-00", brief: "Сайт «под ключ»" }],
};

test("v2: формат и расшифровка", async () => {
  const payload = await OC.encrypt(sample, PASS);

  assert.equal(payload.v, 2);
  assert.equal(payload.kdf, "PBKDF2-SHA256");
  assert.equal(payload.iter, 600000);
  assert.equal(Buffer.from(payload.salt, "base64").length, 16);
  assert.equal(Buffer.from(payload.iv, "base64").length, 12);
  assert.equal(Buffer.from(payload.tag, "base64").length, 16);

  assert.deepEqual(await OC.decrypt(payload, PASS), sample);
});

test("v2: у каждого файла своя соль", async () => {
  const a = await OC.encrypt(sample, PASS);
  const b = await OC.encrypt(sample, PASS);
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.data, b.data);
});

test("v2: неверный пароль", async () => {
  const payload = await OC.encrypt(sample, PASS);
  await assert.rejects(OC.decrypt(payload, PASS + "!"), /Неверный пароль/);
});

test("v2: подмена шифротекста", async () => {
  const payload = await OC.encrypt(sample, PASS);
  payload.data = (payload.data[0] === "A" ? "B" : "A") + payload.data.slice(1);
  await assert.rejects(OC.decrypt(payload, PASS), /Неверный пароль/);
});

test("v2: подозрительные параметры KDF отклоняются", async () => {
  const payload = await OC.encrypt(sample, PASS);

  await assert.rejects(
    OC.decrypt({ ...payload, iter: 1000 }, PASS),
    /Неподдерживаемые параметры/
  );
  await assert.rejects(
    OC.decrypt({ ...payload, iter: 1000000000 }, PASS),
    /Неподдерживаемые параметры/
  );
  await assert.rejects(
    OC.decrypt({ ...payload, kdf: "md5" }, PASS),
    /Неподдерживаемые параметры/
  );
});

test("v1: старые файлы по-прежнему открываются", async () => {
  const legacy = legacyEncrypt(sample, PASS);
  assert.deepEqual(await OC.decrypt(legacy, PASS), sample);
});

test("v1: неверный пароль не проваливает проверку тега", async () => {
  const legacy = legacyEncrypt(sample, PASS);
  await assert.rejects(OC.decrypt(legacy, PASS + "!"), /Неверный пароль/);
});

test("lib.mjs: roundtrip и совместимость с v1", async () => {
  const payload = await encryptData(sample, PASS);
  assert.equal(payload.v, 2);
  assert.deepEqual(await decryptData(payload, PASS), sample);

  const legacy = legacyEncrypt(sample, PASS);
  assert.deepEqual(await decryptData(legacy, PASS), sample);
});

test("неизвестная версия формата отклоняется", async () => {
  await assert.rejects(OC.decrypt({ v: 99 }, PASS), /Неизвестная версия/);
  await assert.rejects(OC.decrypt(null, PASS), /Файл повреждён/);
});

test("admin.html подключает модуль и делегирует ему расшифровку", () => {
  const html = fs.readFileSync(path.join(ROOT, "admin.html"), "utf8");
  assert.match(html, /<script src="assets\/js\/orders-crypto\.js"><\/script>/);
  assert.match(html, /return OrdersCrypto\.decrypt\(encrypted, password\)/);
});
