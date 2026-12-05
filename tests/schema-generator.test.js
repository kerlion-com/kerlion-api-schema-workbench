/* Schema generator tests: node tests/schema-generator.test.js */
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/schema-generator.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);

const generator = context.window.KerlionSchemaGenerator;
const generate = generator.generate;
const DRAFT = "https://json-schema.org/draft/2020-12/schema";

function test(name, callback) {
  try {
    callback();
    console.log("PASS " + name);
  } catch (error) {
    console.error("FAIL " + name);
    throw error;
  }
}

// Basic structures and metadata.
test("generates the Draft 2020-12 object schema", () => {
  const schema = generate([{ id: 1, name: "A" }, { id: 2, name: "B" }]);
  assert.equal(schema.$schema, DRAFT);
  assert.equal(schema.type, "object");
  assert.equal(Object.keys(schema.properties).sort().join(","), "id,name");
  assert.deepEqual(Array.from(schema.required).sort(), ["id", "name"]);
});

test("accepts JSON strings as samples", () => {
  const schema = generate(['{"id":1}', '{"id":2}']);
  assert.equal(schema.properties.id.type, "integer");
});

test("adds an optional title when provided", () => {
  assert.equal(generate([{ id: 1 }], { title: "User response" }).title, "User response");
});

test("omits the title when it is empty", () => {
  assert.equal(Object.hasOwn(generate([{ id: 1 }]), "title"), false);
});

// Required and optional object properties.
test("marks only properties present in every sample as required", () => {
  const schema = generate([{ id: 1, label: "x" }, { id: 2 }]);
  assert.deepEqual(Array.from(schema.required), ["id"]);
  assert.equal(schema.properties.label.type, "string");
});

test("can disable required field inference", () => {
  const schema = generate([{ id: 1 }, { id: 2 }], { requiredFields: false });
  assert.equal(Object.hasOwn(schema, "required"), false);
});

test("sorts property names deterministically", () => {
  const schema = generate([{ z: 1, a: 2 }, { m: 3 }]);
  assert.equal(Object.keys(schema.properties).join(","), "a,m,z");
});

test("preserves prototype-related JSON property names as data", () => {
  const sample = JSON.parse('{"__proto__":{"polluted":true},"constructor":"value","prototype":1}');
  const schema = generate([sample]);
  assert.equal(Object.prototype.hasOwnProperty.call(schema.properties, "__proto__"), true);
  assert.equal(schema.properties["__proto__"].type, "object");
  assert.equal(schema.properties.constructor.type, "string");
  assert.equal(schema.properties.prototype.type, "integer");
  assert.equal(Object.prototype.polluted, undefined);
});

test("handles empty objects", () => {
  const schema = generate([{}, {}]);
  assert.equal(Object.keys(schema.properties).length, 0);
  assert.equal(Object.hasOwn(schema, "required"), false);
});

// Nested objects and arrays.
test("infers nested properties and required fields", () => {
  const schema = generate([
    { profile: { name: "Ada", city: "London" } },
    { profile: { name: "Grace" } }
  ]);
  const profile = schema.properties.profile;
  assert.equal(profile.type, "object");
  assert.equal(Object.keys(profile.properties).join(","), "city,name");
  assert.deepEqual(Array.from(profile.required), ["name"]);
});

test("infers arrays of primitive values", () => {
  const schema = generate([{ tags: ["a", "b"] }, { tags: ["c"] }]);
  assert.equal(schema.properties.tags.type, "array");
  assert.equal(schema.properties.tags.items.type, "string");
});

test("infers arrays of objects", () => {
  const schema = generate([{ users: [{ id: 1 }] }, { users: [{ id: 2, name: "A" }] }]);
  const item = schema.properties.users.items;
  assert.equal(item.type, "object");
  assert.equal(Object.keys(item.properties).join(","), "id,name");
  assert.deepEqual(Array.from(item.required), ["id"]);
});

test("uses an unconstrained items schema for only empty arrays", () => {
  const schema = generate([{ values: [] }, { values: [] }]);
  assert.equal(schema.properties.values.type, "array");
  assert.deepEqual(Object.keys(schema.properties.values.items), []);
});

test("merges item types across mixed arrays", () => {
  const schema = generate([{ values: [1, "one", null] }]);
  assert.equal(schema.properties.values.items.anyOf.length, 3);
});

// Type unions and null values.
test("represents mixed property types with anyOf", () => {
  const schema = generate([{ value: 1 }, { value: "one" }]);
  assert.equal(schema.properties.value.anyOf.length, 2);
});

test("represents nullable properties with anyOf", () => {
  const schema = generate([{ value: null }, { value: true }]);
  assert.equal(schema.properties.value.anyOf.length, 2);
});

test("uses a null type when all observed values are null", () => {
  const schema = generate([{ value: null }, { value: null }]);
  assert.equal(schema.properties.value.type, "null");
});

test("distinguishes integer and number types in a mixed sample set", () => {
  const schema = generate([{ value: 1 }, { value: 1.5 }]);
  assert.equal(schema.properties.value.anyOf.length, 2);
  assert.equal(schema.properties.value.anyOf[0].type, "integer");
  assert.equal(schema.properties.value.anyOf[1].type, "number");
});

// Numeric and enum options.
test("infers observed numeric bounds when enabled", () => {
  const schema = generate([{ count: 2 }, { count: 9 }], { includeNumericBounds: true });
  assert.equal(schema.properties.count.minimum, 2);
  assert.equal(schema.properties.count.maximum, 9);
});

test("omits numeric bounds by default", () => {
  const schema = generate([{ count: 2 }, { count: 9 }]);
  assert.equal(Object.hasOwn(schema.properties.count, "minimum"), false);
  assert.equal(Object.hasOwn(schema.properties.count, "maximum"), false);
});

test("infers unique string enum values when enabled", () => {
  const schema = generate(
    [{ status: "new" }, { status: "done" }, { status: "new" }],
    { inferEnum: true }
  );
  assert.deepEqual(Array.from(schema.properties.status.enum), ["new", "done"]);
});

test("skips enum inference when the configured limit is exceeded", () => {
  const schema = generate(
    [{ status: "a" }, { status: "b" }, { status: "c" }],
    { inferEnum: true, enumLimit: 2 }
  );
  assert.equal(Object.hasOwn(schema.properties.status, "enum"), false);
});

test("allows additional properties by default", () => {
  const schema = generate([{ id: 1 }]);
  assert.equal(Object.hasOwn(schema, "additionalProperties"), false);
});

test("can disallow additional properties", () => {
  const schema = generate([{ id: 1 }], { additionalProperties: false });
  assert.equal(schema.additionalProperties, false);
});

// Input validation and edge cases.
test("rejects an empty samples array", () => {
  assert.throws(() => generate([]), /at least one/i);
});

test("rejects a non-array samples input", () => {
  assert.throws(() => generate({ id: 1 }), /at least one/i);
});

test("reports the one-based index of invalid JSON text", () => {
  assert.throws(() => generate(['{"id":1}', "{invalid"]), /Sample 2/);
});

test("accepts primitive JSON samples", () => {
  assert.equal(generate([1, 2]).type, "integer");
  assert.equal(generate(['"a"', '"b"']).type, "string");
  assert.equal(generate(["true", "false"]).type, "boolean");
});

test("does not mutate supplied object samples", () => {
  const samples = [{ id: 1, nested: { value: "x" } }, { id: 2 }];
  const before = JSON.stringify(samples);
  generate(samples);
  assert.equal(JSON.stringify(samples), before);
});

test("exposes a frozen generator API", () => {
  assert.equal(Object.isFrozen(generator), true);
  assert.equal(typeof generator.generate, "function");
  assert.equal(typeof generator.inferType, "function");
});

console.log("All schema-generator tests passed.");
