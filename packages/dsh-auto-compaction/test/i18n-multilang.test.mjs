import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/* The eight languages DSH's picker exposes and this plugin ships. Chinese is
 * the identity mapping (source strings), so only seven table blocks exist. */
const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "lib", "client.js"), "utf8");

function dictionaryBlock(name) {
  const start = source.indexOf(`var ${name} = {`);
  assert.ok(start >= 0, `dictionary ${name} exists`);
  const end = source.indexOf("\n    };", start);
  assert.ok(end > start, `dictionary ${name} terminates`);
  const block = source.slice(start, end);
  const dict = {};
  for (const m of block.matchAll(/^\s{6}"((?:[^"\\]|\\.)*)":\s*"((?:[^"\\]|\\.)*)",?$/gm)) {
    dict[m[1]] = m[2];
  }
  return dict;
}

const EN = dictionaryBlock("EN");
const TABLES = { ja: dictionaryBlock("JA"), es: dictionaryBlock("ES"), fr: dictionaryBlock("FR"), de: dictionaryBlock("DE"), ru: dictionaryBlock("RU"), pt: dictionaryBlock("PT") };
const LOCALES = ["ja", "es", "fr", "de", "ru", "pt"];

let passed = 0;
function check(name, fn) {
  try { fn(); console.log(`ok   ${name}`); passed += 1; }
  catch (error) { console.log(`FAIL ${name}\n     ${error.message}`); process.exitCode = 1; }
}

check("English dictionary ships 190+ entries", () => {
  assert.ok(Object.keys(EN).length >= 190, `EN has ${Object.keys(EN).length} keys`);
});

for (const lang of LOCALES) {
  check(`${lang} dictionary has every English key`, () => {
    const dict = TABLES[lang];
    const missing = Object.keys(EN).filter((k) => !(k in dict));
    assert.deepEqual(missing, [], `${lang} missing keys`);
  });
  check(`${lang} dictionary keeps every placeholder`, () => {
    const dict = TABLES[lang];
    const bad = Object.keys(EN).filter((k) => {
      const a = [...EN[k].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
      const b = [...dict[k].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
      return a !== b;
    });
    assert.deepEqual(bad, [], `${lang} placeholder mismatches`);
  });
  check(`${lang} dictionary has no untranslated English leftovers`, () => {
    // A handful of tokens are intentionally language-neutral (tokens, /compact,
    // model names); require most strings to differ from English.
    const dict = TABLES[lang];
    const same = Object.keys(EN).filter((k) => dict[k] === EN[k]);
    assert.ok(same.length < Object.keys(EN).length * 0.25, `${lang} still matches English on ${same.length}/${Object.keys(EN).length} keys`);
  });
}

check("locale.register receives all eight dictionaries", () => {
  assert.match(source, /locale\.register\(NS,\s*\{[^}]*zh:\s*mirrorDictionary\(\)[^}]*en:\s*EN[^}]*ja:\s*JA[^}]*es:\s*ES[^}]*fr:\s*FR[^}]*de:\s*DE[^}]*ru:\s*RU[^}]*pt:\s*PT[^}]*\}/s);
});

check("normalizeUiLocale maps BCP47 tags and falls back to English", () => {
  const m = source.match(/function normalizeUiLocale\(value\) \{([\s\S]*?)\n    \}/);
  assert.ok(m, "normalizeUiLocale found");
  const body = m[1];
  assert.match(body, /SUPPORTED_LOCALES/, "uses the supported-locale set");
  assert.match(body, /split\("-"\)/, "splits BCP47 primary subtag");
  assert.match(body, /return "en"/, "falls back to English");
});

check("t() selects the active dictionary, not just English", () => {
  const m = source.match(/function dictionaryFor\(locale\) \{([\s\S]*?)\n    \}/);
  assert.ok(m, "dictionaryFor found");
  for (const [name, varName] of [["en", "EN"], ["ja", "JA"], ["es", "ES"], ["fr", "FR"], ["de", "DE"], ["ru", "RU"], ["pt", "PT"]]) {
    assert.match(m[1], new RegExp(`locale === "${name}"\\)\\s*return ${varName}`), `${name} maps to ${varName}`);
  }
});

console.log(`\n${passed} checks passed`);
