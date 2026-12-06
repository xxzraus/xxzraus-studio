/*
 * Одноразовая миграция заявок на формат v2 (PBKDF2-SHA256 + соль).
 *
 * Запускать из папки portfolio, там где лежат orders-config.json и т.д.:
 *
 *   # просто переупаковать старые v1 в v2 (пароль тот же)
 *   $env:ADMIN_PASSPHRASE = "старый пароль"
 *   node scripts/migrate-kdf.mjs
 *
 *   # и заодно сменить пароль на новый (старым расшифруем, новым зашифруем)
 *   $env:ADMIN_PASSPHRASE = "старый пароль"
 *   $env:NEW_ADMIN_PASSPHRASE = "новый пароль"
 *   node scripts/migrate-kdf.mjs
 *
 * Пароль короче 16 символов миграция не пропустит без флага --force:
 * PBKDF2 замедляет перебор, но слабый пароль всё равно подберут.
 */
import fs from "node:fs";
import { readJson, writeJson, decryptData, encryptData } from "./lib.mjs";

const OLD = process.env.ADMIN_PASSPHRASE || "";
const NEXT = process.env.NEW_ADMIN_PASSPHRASE || OLD;
const FORCE = process.argv.includes("--force");
const MIN_LENGTH = 16;
const FILES = ["orders-credential.json", "orders-encrypted.json"];

if (!OLD) {
  console.error("Задайте ADMIN_PASSPHRASE (текущий пароль от админки).");
  process.exit(1);
}

if (NEXT.length < MIN_LENGTH && !FORCE) {
  console.error(
    `Новый пароль короче ${MIN_LENGTH} символов — такой перебирается.\n` +
      "Придумайте фразу из 4–5 случайных слов (~20+ символов) или добавьте --force,\n" +
      "если хотите оставить текущий пароль."
  );
  process.exit(1);
}

let changed = 0;

for (const file of FILES) {
  if (!fs.existsSync(file)) {
    console.log(`— ${file}: файла нет, пропускаю`);
    continue;
  }

  const payload = readJson(file);
  const version = payload && payload.v;

  let plain;
  try {
    plain = await decryptData(payload, OLD);
  } catch {
    console.error(`— ${file}: не расшифровался. Проверьте ADMIN_PASSPHRASE.`);
    process.exitCode = 1;
    continue;
  }

  if (version === 2 && NEXT === OLD) {
    console.log(`— ${file}: уже v2, пароль не меняется — пропускаю`);
    continue;
  }

  writeJson(file, await encryptData(plain, NEXT));
  console.log(`— ${file}: ${version === 2 ? "v2" : "v1"} -> v2 (PBKDF2 600000, соль 16 байт)`);
  changed += 1;
}

if (process.exitCode) {
  console.error("\nНе все файлы мигрированы. Исправьте пароль и повторите.");
  process.exit(process.exitCode);
}

if (!changed) {
  console.log("\nВсё уже в v2, менять нечего.");
  process.exit(0);
}

console.log("\nГотово. Дальше:");
if (NEXT !== OLD) {
  console.log("1. Обновите секрет ADMIN_PASSPHRASE в GitHub → Settings → Secrets → Actions.");
  console.log("2. Старые шифротексты остались в истории git. Если прежний пароль был слабым —");
  console.log("   перепишите историю (git filter-repo) или перенесите заявки из публичного репозитория.");
} else {
  console.log("1. Старые v1-шифротексты остались в истории git — это нормально, если пароль сильный.");
  console.log("2. Если пароль короче 16 символов, смените его: PBKDF2 замедляет перебор, но не спасает слабый пароль.");
}
console.log("3. Закоммитьте orders-*.json: следующий запуск Actions продолжит уже в v2.");
