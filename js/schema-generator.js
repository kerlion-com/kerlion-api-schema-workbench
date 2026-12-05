/**
 * KERLION API Schema Workbench
 * JSON Schema inference engine.
 * Generates a conservative JSON Schema from one or more JSON samples.
 */
(function (global) {
  "use strict";

  const DRAFT = "https://json-schema.org/draft/2020-12/schema";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function inferType(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    if (isPlainObject(value)) return "object";
    if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
    return typeof value;
  }

  function unique(values) {
    return Array.from(new Set(values));
  }

  function inferNode(values, options, path) {
    const types = unique(values.map(inferType));
    const nonNull = values.filter(value => value !== null);

    if (nonNull.length === 0) return { type: "null" };

    if (types.length > 1) {
      const branches = [];
      for (const type of types) {
        const subset = values.filter(value => inferType(value) === type);
        branches.push(inferSingleType(subset, type, options, path));
      }
      return branches.length === 1 ? branches[0] : { anyOf: branches };
    }

    return inferSingleType(values, types[0], options, path);
  }

  function inferSingleType(values, type, options, path) {
    if (type === "object") {
      const objects = values.filter(isPlainObject);
      const keys = unique(objects.flatMap(object => Object.keys(object))).sort();
      const properties = Object.create(null);
      const required = [];

      for (const key of keys) {
        const present = objects.filter(object => Object.prototype.hasOwnProperty.call(object, key));
        properties[key] = inferNode(present.map(object => object[key]), options, path.concat(key));
        if (present.length === objects.length) required.push(key);
      }

      const schema = { type: "object", properties };
      if (required.length && options.requiredFields) schema.required = required;
      if (options.additionalProperties === false) schema.additionalProperties = false;
      return schema;
    }

    if (type === "array") {
      const arrays = values.filter(Array.isArray);
      const items = arrays.flat();
      return {
        type: "array",
        items: items.length ? inferNode(items, options, path.concat("*")) : {}
      };
    }

    if (type === "integer" || type === "number") {
      const numbers = values.filter(value => typeof value === "number" && Number.isFinite(value));
      const schema = { type: type === "integer" && numbers.every(Number.isInteger) ? "integer" : "number" };
      if (options.includeNumericBounds && numbers.length) {
        schema.minimum = Math.min(...numbers);
        schema.maximum = Math.max(...numbers);
      }
      return schema;
    }

    if (type === "string") {
      const schema = { type: "string" };
      if (options.inferEnum) {
        const valuesUnique = unique(values);
        if (valuesUnique.length > 0 && valuesUnique.length <= options.enumLimit) schema.enum = valuesUnique;
      }
      return schema;
    }

    return { type };
  }

  function generate(samples, userOptions) {
    const options = Object.assign({
      requiredFields: true,
      additionalProperties: true,
      inferEnum: false,
      enumLimit: 20,
      includeNumericBounds: false,
      title: ""
    }, userOptions || {});

    if (!Array.isArray(samples) || samples.length === 0) {
      throw new TypeError("Provide at least one JSON sample.");
    }

    const cloned = samples.map((sample, index) => {
      if (typeof sample === "string") {
        try { return JSON.parse(sample); }
        catch (error) { throw new SyntaxError("Sample " + (index + 1) + ": " + error.message); }
      }
      return sample;
    });

    const schema = inferNode(cloned, options, []);
    return Object.assign(
      { $schema: DRAFT },
      options.title ? { title: String(options.title) } : {},
      schema
    );
  }

  global.KerlionSchemaGenerator = Object.freeze({ generate, inferType });
})(typeof window !== "undefined" ? window : globalThis);
