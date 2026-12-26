import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseBeyondSat } from "../app/beyond-sat.ts";

const sample = JSON.parse(await readFile(new URL("../samples/beyondsat-sample.json", import.meta.url), "utf8"));
const preview = parseBeyondSat(sample);

assert.equal(preview.errors.length, 0, preview.errors.join(" "));
assert.ok(preview.payload, "sample should produce a save payload");
assert.deepEqual(Object.keys(preview.modules), ["ebrw_m1", "ebrw_m2", "math_m1", "math_m2"]);
assert.equal(preview.modules.ebrw_m1.question_count, 2);
assert.equal(preview.modules.ebrw_m2.question_count, 1);
assert.equal(preview.modules.math_m1.question_count, 2);
assert.equal(preview.modules.math_m2.question_count, 1);

const modules = preview.payload.modules;
for (const [key, moduleRow] of Object.entries(modules)) {
  const payload = moduleRow.payload;
  const encoded = JSON.stringify(payload);
  assert.equal(encoded.includes('"answer"'), false, `${key} payload leaked answer`);
  assert.equal(encoded.includes("answer_key"), false, `${key} payload leaked answer_key`);
  assert.equal(encoded.includes("correct_answer"), false, `${key} payload leaked correct_answer`);
  for (const question of payload.questions) {
    assert.equal("answer" in question, false);
    assert.equal("answer_key" in question, false);
    assert.equal("correct_answer" in question, false);
  }
}

assert.equal(modules.ebrw_m1.payload.passages[0].text.includes("7:30"), true);
assert.equal(modules.math_m1.payload.questions[1].kind, "short");
assert.equal(modules.math_m2.payload.questions[0].kind, "short");
assert.equal(modules.ebrw_m1.answer_key.e1, "To let students read before first period");
assert.equal(modules.math_m1.answer_key.m2, "15");

console.log("Beyond SAT sample mapped cleanly with isolated answer keys.");
