/* Lightweight Node.js tests: node tests/schema-generator.test.js */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname, "../js/schema-generator.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const generate = context.window.KerlionSchemaGenerator.generate;

const basic = generate([{ id: 1, name: "A" }, { id: 2, name: "B" }]);
assert.equal(basic.type, "object");
assert.deepEqual(Object.keys(basic.properties).sort(), ["id", "name"]);
assert.deepEqual(Array.from(basic.required).sort(), ["id", "name"]);

const optional = generate([{ id: 1, label: "x" }, { id: 2 }]);
assert.deepEqual(Array.from(optional.required), ["id"]);
assert.equal(optional.properties.label.type, "string");

const mixed = generate([{ value: 1 }, { value: "one" }]);
assert.equal(mixed.properties.value.anyOf.length, 2);

const arrays = generate([{ tags: ["a", "b"] }, { tags: ["c"] }]);
assert.equal(arrays.properties.tags.type, "array");
assert.equal(arrays.properties.tags.items.type, "string");

const nullable = generate([{ value: null }, { value: true }]);
assert.equal(nullable.properties.value.anyOf.length, 2);

assert.throws(() => generate([]), /at least one/i);
assert.throws(() => generate(["{invalid"]), /Sample 1/);

const enumSchema = generate([{ status: "new" }, { status: "done" }], { inferEnum: true });
assert.deepEqual(Array.from(enumSchema.properties.status.enum), ["new", "done"]);

const bounds = generate([{ count: 2 }, { count: 9 }], { includeNumericBounds: true });
assert.equal(bounds.properties.count.minimum, 2);
assert.equal(bounds.properties.count.maximum, 9);

console.log("All schema-generator tests passed.");
