/* Schema validator tests: node tests/schema-validator.test.js */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/schema-validator.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const validate = context.window.KerlionSchemaValidator.validate;
const DRAFT = "https://json-schema.org/draft/2020-12/schema";

function test(name, callback) {
  try { callback(); console.log("PASS " + name); }
  catch (error) { console.error("FAIL " + name); throw error; }
}

test("accepts valid object data with required and typed properties", () => {
  const result = validate(
    { $schema: DRAFT, type: "object", required: ["id"], properties: { id: { type: "integer" }, name: { type: "string" } } },
    { id: 7, name: "Ada" }
  );
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
});

test("reports a missing required property", () => {
  const result = validate({ type: "object", required: ["id"], properties: { id: { type: "integer" } } }, {});
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].keyword, "required");
});

test("reports a type mismatch and the JSON Pointer path", () => {
  const result = validate({ type: "object", properties: { profile: { type: "object", properties: { age: { type: "integer" } } } } }, { profile: { age: "old" } });
  assert.equal(result.errors[0].instancePath, "/profile/age");
  assert.equal(result.errors[0].keyword, "type");
});

test("supports additionalProperties false", () => {
  const result = validate({ type: "object", properties: { id: { type: "integer" } }, additionalProperties: false }, { id: 1, extra: true });
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].keyword, "additionalProperties");
});

test("supports enum and const", () => {
  assert.equal(validate({ enum: ["draft", "live"] }, "live").valid, true);
  assert.equal(validate({ const: 3 }, 4).valid, false);
});

test("supports numeric bounds and multipleOf", () => {
  const schema = { type: "number", minimum: 2, maximum: 8, multipleOf: 2 };
  assert.equal(validate(schema, 4).valid, true);
  assert.equal(validate(schema, 9).valid, false);
});

test("supports string length and pattern constraints", () => {
  const schema = { type: "string", minLength: 3, maxLength: 6, pattern: "^[A-Z]+$" };
  assert.equal(validate(schema, "ABCD").valid, true);
  assert.equal(validate(schema, "ab").valid, false);
});

test("supports array item schemas, size limits, and uniqueness", () => {
  const schema = { type: "array", minItems: 1, maxItems: 3, uniqueItems: true, items: { type: "integer" } };
  assert.equal(validate(schema, [1, 2]).valid, true);
  assert.equal(validate(schema, [1, 1]).valid, false);
  assert.equal(validate(schema, ["1"]).valid, false);
});

test("compares nested array and object constants structurally", () => {
  assert.equal(validate({ const: { a: [1, 2] } }, { a: [1, 2] }).valid, true);
  assert.equal(validate({ const: { a: [1, 2] } }, { a: [2, 1] }).valid, false);
});

test("escapes special characters in JSON Pointer paths", () => {
  const result = validate({ type: "object", properties: { "a/b": { type: "integer" } } }, { "a/b": "x" });
  assert.equal(result.errors[0].instancePath, "/a~1b");
});

test("rejects unsupported keywords instead of silently ignoring them", () => {
  const result = validate({ $ref: "#/$defs/item" }, {});
  assert.equal(result.schemaValid, false);
  assert.equal(result.errors[0].keyword, "unsupportedKeyword");
});

test("reports invalid schema structure", () => {
  const result = validate({ type: "unknown" }, "anything");
  assert.equal(result.schemaValid, false);
});

test("distinguishes invalid schema JSON from invalid instance JSON", () => {
  assert.equal(validate("{bad", "{}").errors[0].keyword, "schemaParse");
  assert.equal(validate("{}", "{bad").errors[0].keyword, "dataParse");
});

test("does not execute or mutate supplied JSON data", () => {
  const data = JSON.parse('{"__proto__":{"polluted":true},"constructor":"x"}');
  validate({ type: "object", properties: { "__proto__": { type: "object" } } }, data);
  assert.equal(Object.prototype.polluted, undefined);
});

console.log("All schema-validator tests passed.");
