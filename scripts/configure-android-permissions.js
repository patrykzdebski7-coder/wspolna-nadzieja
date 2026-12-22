import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const manifestPath = resolve("android/app/src/main/AndroidManifest.xml");
let manifest;
try {
  manifest = readFileSync(manifestPath, "utf8");
} catch (error) {
  console.error("Nie znaleziono AndroidManifest.xml po wygenerowaniu projektu:", error.message);
  process.exit(1);
}

const permissions = [
  "android.permission.RECORD_AUDIO",
  "android.permission.MODIFY_AUDIO_SETTINGS"
];
const missing = permissions.filter(permission =>
  !manifest.includes('android:name="' + permission + '"')
);
if (missing.length) {
  const openingTag = manifest.match(/<manifest\\b[^>]*>/);
  if (!openingTag) throw new Error("Nieprawidłowy AndroidManifest.xml: brak znacznika manifest.");
  const declarations = missing
    .map(permission => '    <uses-permission android:name="' + permission + '" />')
    .join("\n");
  manifest = manifest.replace(openingTag[0], openingTag[0] + "\n" + declarations);
  writeFileSync(manifestPath, manifest);
}
for (const permission of permissions) {
  if (!manifest.includes('android:name="' + permission + '"')) {
    throw new Error("Nie udało się dodać uprawnienia: " + permission);
  }
}
console.log("Android: uprawnienia mikrofonu i audio skonfigurowane.");
