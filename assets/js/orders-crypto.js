/*
 * Шифрование заявок и owner-токена BrewPage.
 *
 * Формат v2 (текущий):
 *   { v: 2, kdf: "PBKDF2-SHA256", iter: 600000,
 *     salt: <base64, 16 байт>, iv: <base64, 12 байт>,
 *     tag: <base64, 16 байт>, data: <base64> }
 *
 * Ключ: PBKDF2-HMAC-SHA256(пароль, соль, iter) -> 32 байта -> AES-256-GCM.
 * Соль своя у каждого файла, поэтому одинаковые пароли дают разные ключи,
 * а перебор одной таблицей (rainbow table) невозможен.
 *
 * Формат v1 (устаревший, только чтение): ключ = SHA-256(пароль), без соли.
 * Он оставлен, чтобы старые файлы открывались; encrypt всегда пишет v2.
 *
 * Файл — обычный (не module) скрипт: работает и через file://, и на GitHub Pages.
 */
(function (root) {
  "use strict";

  var VERSION = 2;
  var KDF = "PBKDF2-SHA256";
  var DEFAULT_ITERATIONS = 600000;
  var MIN_ITERATIONS = 100000;
  var MAX_ITERATIONS = 5000000;
  var SALT_BYTES = 16;
  var IV_BYTES = 12;
  var TAG_BYTES = 16;

  function webCrypto() {
    var c = root.crypto;
    if (!c || !c.subtle) {
      throw new Error("Браузер не поддерживает Web Crypto. Откройте в Chrome или Edge.");
    }
    return c;
  }

  function toBase64(bytes) {
    var binary = "";
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return root.btoa(binary);
  }

  function fromBase64(value) {
    var binary = root.atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encode(value) {
    return new TextEncoder().encode(value);
  }

  function iterationsOf(payload) {
    var iter = payload.iter;
    if (typeof iter !== "number" || !Number.isInteger(iter) ||
        iter < MIN_ITERATIONS || iter > MAX_ITERATIONS) {
      throw new Error("Неподдерживаемые параметры шифрования.");
    }
    return iter;
  }

  async function deriveKey(password, salt, iterations) {
    var subtle = webCrypto().subtle;
    var base = await subtle.importKey("raw", encode(password), "PBKDF2", false, ["deriveKey"]);
    return subtle.deriveKey(
      { name: "PBKDF2", salt: salt, iterations: iterations, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function decryptWith(key, iv, data, tag) {
    var combined = new Uint8Array(data.length + tag.length);
    combined.set(data, 0);
    combined.set(tag, data.length);
    var plain = await webCrypto().subtle.decrypt(
      { name: "AES-GCM", iv: iv, tagLength: 128 },
      key,
      combined
    );
    return JSON.parse(new TextDecoder().decode(plain));
  }

  async function encrypt(value, password) {
    if (typeof password !== "string" || password.length === 0) {
      throw new Error("Пустой пароль.");
    }
    var c = webCrypto();
    var salt = c.getRandomValues(new Uint8Array(SALT_BYTES));
    var iv = c.getRandomValues(new Uint8Array(IV_BYTES));
    var key = await deriveKey(password, salt, DEFAULT_ITERATIONS);
    var cipher = await c.subtle.encrypt(
      { name: "AES-GCM", iv: iv },
      key,
      encode(JSON.stringify(value))
    );
    var bytes = new Uint8Array(cipher);
    var data = bytes.slice(0, bytes.length - TAG_BYTES);
    var tag = bytes.slice(bytes.length - TAG_BYTES);
    return {
      v: VERSION,
      kdf: KDF,
      iter: DEFAULT_ITERATIONS,
      salt: toBase64(salt),
      iv: toBase64(iv),
      tag: toBase64(tag),
      data: toBase64(data)
    };
  }

  async function decrypt(payload, password) {
    if (!payload || typeof payload !== "object") {
      throw new Error("Файл повреждён.");
    }
    if (typeof password !== "string" || password.length === 0) {
      throw new Error("Пустой пароль.");
    }

    var key;
    if (payload.v === 1) {
      // Старый формат: ключ = один SHA-256 от пароля. Только чтение.
      var digest = await webCrypto().subtle.digest("SHA-256", encode(password));
      key = await webCrypto().subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["decrypt"]);
    } else if (payload.v === 2) {
      if (payload.kdf !== KDF) {
        throw new Error("Неподдерживаемые параметры шифрования.");
      }
      key = await deriveKey(password, fromBase64(payload.salt), iterationsOf(payload));
    } else {
      throw new Error("Неизвестная версия формата.");
    }

    try {
      return await decryptWith(key, fromBase64(payload.iv), fromBase64(payload.data), fromBase64(payload.tag));
    } catch (error) {
      throw new Error("Неверный пароль или файл повреждён.");
    }
  }

  root.OrdersCrypto = {
    VERSION: VERSION,
    DEFAULT_ITERATIONS: DEFAULT_ITERATIONS,
    encrypt: encrypt,
    decrypt: decrypt
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
