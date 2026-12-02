import assert from "node:assert/strict";
import {
  continuationInstruction,
  expectedSections,
  looksTruncated,
  mergeSummary,
  rewriteInstruction,
  stripTruncationMarkers,
  validateSummary,
} from "../lib/summary.js";

const cases = [];
function test(name, fn) { cases.push({ name, fn }); }

test("expectedSections reads ## and ### outside code fences", () => {
  const template = "## A\n```\n## not a section\n```\n### B\n";
  assert.deepEqual(expectedSections(template), ["A", "B"]);
});

test("validateSummary accepts all sections", () => {
  const result = validateSummary("## A\n- x\n\n## B\n- y", ["A", "B"]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.missing, []);
});

test("validateSummary reports missing sections", () => {
  const result = validateSummary("## A\n- x", ["A", "B"]);
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ["B"]);
});

test("validateSummary rejects a trailing truncation marker", () => {
  const result = validateSummary("## A\n- x\n…（截断）", ["A"]);
  assert.equal(result.ok, false);
  assert.equal(result.truncated, true);
});

test("validateSummary rejects a document ending on a heading", () => {
  const result = validateSummary("## A\n- x\n\n## B\n", ["A", "B"]);
  assert.equal(result.ok, false);
  assert.equal(result.endsWithHeading, true);
});

test("stripTruncationMarkers removes the marker only", () => {
  assert.equal(stripTruncationMarkers("## A\n- x\n…（截断）"), "## A\n- x");
  assert.equal(looksTruncated("## A\n- x\n…（截断）"), true);
});

test("issue #1: a substantial untitled checkpoint is accepted", () => {
  const body = "用户要求修复压缩失败，已确认根因在重试消息缺少来源标识。".repeat(40);
  assert.ok(body.length >= 1_000);
  const result = validateSummary(body, ["用户主要请求与意图", "关键技术概念"], { allowUntitled: true });
  assert.equal(result.ok, true);
  assert.equal(result.untitledAccepted, true);
  assert.deepEqual(result.missing, []);
});

test("issue #1: untitled escape hatch stays off by default", () => {
  const body = "用户要求修复压缩失败。".repeat(100);
  assert.ok(body.length >= 1_000);
  const result = validateSummary(body, ["用户主要请求与意图"]);
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ["用户主要请求与意图"]);
});

test("issue #1: below the 1000-char floor is still rejected", () => {
  const body = "用户要求修复压缩失败。".repeat(24);
  assert.ok(body.length < 1_000);
  const result = validateSummary(body, ["用户主要请求与意图"], { allowUntitled: true });
  assert.equal(result.ok, false);
  assert.equal(result.untitledAccepted, undefined);
});

test("issue #1: a partially titled checkpoint is still rejected", () => {
  const body = "## 用户主要请求与意图\n" + "内容说明。".repeat(200);
  assert.ok(body.length >= 1_000);
  const result = validateSummary(body, ["用户主要请求与意图", "关键技术概念"], { allowUntitled: true });
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ["关键技术概念"]);
});

test("issue #1: truncation marker still wins over untitled acceptance", () => {
  const body = "用户要求修复压缩失败。".repeat(30) + "…（截断）";
  const result = validateSummary(body, ["用户主要请求与意图"], { allowUntitled: true });
  assert.equal(result.ok, false);
  assert.equal(result.truncated, true);
});

test("issue #1: custom floor via minUntitledChars", () => {
  const body = "短摘要".repeat(30);
  const result = validateSummary(body, ["用户主要请求与意图"], { allowUntitled: true, minUntitledChars: 50 });
  assert.equal(result.ok, true);
  assert.equal(result.untitledAccepted, true);
});

test("issue #1: headings match despite numbering, punctuation and width", () => {
  const text = [
    "## １．用户主要请求与意图：",
    "- a",
    "",
    "### 2、 文件 与 代码",
    "- b",
  ].join("\n");
  const result = validateSummary(text, ["用户主要请求与意图", "文件与代码"], {});
  assert.equal(result.ok, true, result.reason);
  assert.deepEqual(result.missing, []);
});

test("issue #1: unrelated headings must not pass", () => {
  const text = "## 完全不相干的内容\n- a";
  const result = validateSummary(text, ["用户主要请求与意图", "文件与代码"], {});
  assert.equal(result.ok, false);
  assert.deepEqual(result.missing, ["用户主要请求与意图", "文件与代码"]);
});

test("mergeSummary drops a repeated heading at the seam", () => {
  assert.equal(mergeSummary("## A\n- x", "## A\n- y"), "## A\n- x\n- y");
});

test("mergeSummary keeps a new section with a blank line", () => {
  assert.equal(mergeSummary("## A\n- x", "## B\n- y"), "## A\n- x\n\n## B\n- y");
});

test("mergeSummary continues a mid-sentence cut without a paragraph break", () => {
  assert.equal(mergeSummary("- 官方：10/29 Ams", "terdam"), "- 官方：10/29 Amsterdam");
});

test("retry instructions name the missing sections", () => {
  const validation = { missing: ["B", "C"] };
  assert.match(continuationInstruction(validation), /B、C/);
  assert.match(rewriteInstruction(validation, 12_288), /12288/);
});

test("retry instructions follow the English template when asked", () => {
  const validation = { missing: ["Key Technical Concepts", "Files and Code"] };
  const continued = continuationInstruction(validation, "en");
  assert.match(continued, /Continue it from the exact break point/);
  assert.match(continued, /Key Technical Concepts, Files and Code/);
  const rewrite = rewriteInstruction(validation, 12_288, "en");
  assert.match(rewrite, /incomplete/);
  assert.match(rewrite, /12288/);
  assert.doesNotMatch(rewrite, /交接文档/);
});

test("a Chinese template keeps Chinese retry instructions", () => {
  const continued = continuationInstruction({ missing: ["当前工作"] }, "zh");
  assert.match(continued, /交接文档/);
  assert.match(continued, /当前工作/);
});

test("truncation markers are detected in both languages", () => {
  assert.equal(looksTruncated("## A\n- x（截断）"), true);
  assert.equal(looksTruncated("## A\n- x (truncated)"), true);
  assert.equal(looksTruncated("## A\n- x [truncated]"), true);
  assert.equal(looksTruncated("## A\n- x"), false);
  assert.equal(stripTruncationMarkers("## A\n- x (truncated)"), "## A\n- x");
  assert.equal(stripTruncationMarkers("## A\n- x（截断）"), "## A\n- x");
});

let failed = 0;
for (const { name, fn } of cases) {
  try { fn(); console.log(`ok   ${name}`); }
  catch (error) { failed += 1; console.log(`FAIL ${name}\n     ${error.message}`); }
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
process.exitCode = failed === 0 ? 0 : 1;
