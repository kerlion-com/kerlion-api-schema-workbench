/**
 * KERLION API Schema Workbench
 * Local JSON Schema validation engine.
 *
 * Supported validation keywords:
 * $schema, type, enum, const, properties, required, additionalProperties,
 * items, minItems, maxItems, uniqueItems, minimum, maximum, exclusiveMinimum,
 * exclusiveMaximum, multipleOf, minLength, maxLength, pattern.
 *
 * This is a deliberately scoped validator, not a complete implementation of
 * every JSON Schema Draft 2020-12 vocabulary or reference keyword.
 */
(function (global) {
  "use strict";

  const DRAFT = "https://json-schema.org/draft/2020-12/schema";
  const SUPPORTED_TYPES = new Set(["null", "boolean", "object", "array", "number", "integer", "string"]);
  const SUPPORTED_KEYWORDS = new Set([
    "$schema", "title", "description", "type", "enum", "const", "properties",
    "required", "additionalProperties", "items", "minItems", "maxItems",
    "uniqueItems", "minimum", "maximum", "exclusiveMinimum",
    "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "pattern"
  ]);

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function escapePointerSegment(value) {
    return String(value).replace(/~/g, "~0").replace(/\//g, "~1");
  }

  function jsonEqual(left, right) {
    if (left === right) return true;
    if (typeof left !== typeof right || left === null || right === null) return false;
    if (Array.isArray(left) || Array.isArray(right)) {
      return Array.isArray(left) && Array.isArray(right) &&
        left.length === right.length && left.every((item, index) => jsonEqual(item, right[index]));
    }
    if (!isObject(left) || !isObject(right)) return false;
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length &&
      leftKeys.every((key, index) => key === rightKeys[index] && jsonEqual(left[key], right[key]));
  }

  function addError(errors, instancePath, keyword, message, schemaPath) {
    errors.push({
      instancePath: instancePath || "/",
      schemaPath: schemaPath || "#",
      keyword,
      message
    });
  }

  function validateSchemaNode(schema, schemaPath, errors, depth) {
    if (depth > 100) {
      addError(errors, "/", "schema", "Schema nesting exceeds the maximum supported depth.", schemaPath);
      return false;
    }
    if (!isObject(schema)) {
      addError(errors, "/", "schema", "Each schema definition must be a JSON object.", schemaPath);
      return false;
    }

    let valid = true;
    const keys = Object.keys(schema);
    for (const key of keys) {
      if (!SUPPORTED_KEYWORDS.has(key)) {
        addError(errors, "/", "unsupportedKeyword", "Unsupported schema keyword: " + key, schemaPath + "/" + escapePointerSegment(key));
        valid = false;
      }
    }

    if (Object.prototype.hasOwnProperty.call(schema, "$schema") && schema.$schema !== DRAFT) {
      addError(errors, "/", "$schema", "Only JSON Schema Draft 2020-12 is supported.", schemaPath + "/$schema");
      valid = false;
    }

    if (Object.prototype.hasOwnProperty.call(schema, "type")) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.length || types.some(type => !SUPPORTED_TYPES.has(type))) {
        addError(errors, "/", "type", "The type keyword must contain supported JSON Schema types.", schemaPath + "/type");
        valid = false;
      }
    }

    if (Object.prototype.hasOwnProperty.call(schema, "enum") && (!Array.isArray(schema.enum) || schema.enum.length === 0)) {
      addError(errors, "/", "enum", "The enum keyword must be a non-empty array.", schemaPath + "/enum");
      valid = false;
    }

    if (Object.prototype.hasOwnProperty.call(schema, "properties")) {
      if (!isObject(schema.properties)) {
        addError(errors, "/", "properties", "The properties keyword must be an object.", schemaPath + "/properties");
        valid = false;
      } else {
        for (const key of Object.keys(schema.properties)) {
          if (!validateSchemaNode(schema.properties[key], schemaPath + "/properties/" + escapePointerSegment(key), errors, depth + 1)) valid = false;
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(schema, "required")) {
      if (!Array.isArray(schema.required) || schema.required.some(key => typeof key !== "string") ||
          new Set(schema.required).size !== schema.required.length) {
        addError(errors, "/", "required", "The required keyword must be an array of unique strings.", schemaPath + "/required");
        valid = false;
      }
    }

    if (Object.prototype.hasOwnProperty.call(schema, "additionalProperties") &&
        typeof schema.additionalProperties !== "boolean" && !isObject(schema.additionalProperties)) {
      addError(errors, "/", "additionalProperties", "additionalProperties must be a boolean or a schema object.", schemaPath + "/additionalProperties");
      valid = false;
    } else if (isObject(schema.additionalProperties)) {
      if (!validateSchemaNode(schema.additionalProperties, schemaPath + "/additionalProperties", errors, depth + 1)) valid = false;
    }

    if (Object.prototype.hasOwnProperty.call(schema, "items") && !validateSchemaNode(schema.items, schemaPath + "/items", errors, depth + 1)) valid = false;

    const numericKeywords = ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf"];
    for (const key of numericKeywords) {
      if (Object.prototype.hasOwnProperty.call(schema, key) && (typeof schema[key] !== "number" || !Number.isFinite(schema[key]) || (key === "multipleOf" && schema[key] <= 0))) {
        addError(errors, "/", key, key + " must be a finite " + (key === "multipleOf" ? "positive" : "number") + ".", schemaPath + "/" + key);
        valid = false;
      }
    }

    const countKeywords = ["minItems", "maxItems", "minLength", "maxLength"];
    for (const key of countKeywords) {
      if (Object.prototype.hasOwnProperty.call(schema, key) && (!Number.isInteger(schema[key]) || schema[key] < 0)) {
        addError(errors, "/", key, key + " must be a non-negative integer.", schemaPath + "/" + key);
        valid = false;
      }
    }

    if (Object.prototype.hasOwnProperty.call(schema, "uniqueItems") && typeof schema.uniqueItems !== "boolean") {
      addError(errors, "/", "uniqueItems", "uniqueItems must be a boolean.", schemaPath + "/uniqueItems");
      valid = false;
    }

    if (Object.prototype.hasOwnProperty.call(schema, "pattern")) {
      if (typeof schema.pattern !== "string") {
        addError(errors, "/", "pattern", "pattern must be a string.", schemaPath + "/pattern");
        valid = false;
      } else {
        try { new RegExp(schema.pattern, "u"); }
        catch (error) {
          addError(errors, "/", "pattern", "pattern is not a valid regular expression.", schemaPath + "/pattern");
          valid = false;
        }
      }
    }

    return valid;
  }

  function matchesType(value, type) {
    switch (type) {
      case "null": return value === null;
      case "boolean": return typeof value === "boolean";
      case "object": return isObject(value);
      case "array": return Array.isArray(value);
      case "number": return typeof value === "number" && Number.isFinite(value);
      case "integer": return typeof value === "number" && Number.isInteger(value);
      case "string": return typeof value === "string";
      default: return false;
    }
  }

  function validateValue(value, schema, instancePath, schemaPath, errors, depth) {
    if (depth > 100) {
      addError(errors, instancePath, "depth", "Data nesting exceeds the maximum supported depth.", schemaPath);
      return;
    }

    if (Object.prototype.hasOwnProperty.call(schema, "type")) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.some(type => matchesType(value, type))) {
        addError(errors, instancePath, "type", "Expected " + types.join(" or ") + " but received " + inferType(value) + ".", schemaPath + "/type");
        return;
      }
    }

    if (Object.prototype.hasOwnProperty.call(schema, "const") && !jsonEqual(value, schema.const)) {
      addError(errors, instancePath, "const", "Value does not match the required constant.", schemaPath + "/const");
    }
    if (Array.isArray(schema.enum) && !schema.enum.some(item => jsonEqual(value, item))) {
      addError(errors, instancePath, "enum", "Value is not one of the allowed enum values.", schemaPath + "/enum");
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      for (const [key, test, message] of [
        ["minimum", value >= schema.minimum, "Value must be greater than or equal to " + schema.minimum + "."],
        ["maximum", value <= schema.maximum, "Value must be less than or equal to " + schema.maximum + "."],
        ["exclusiveMinimum", value > schema.exclusiveMinimum, "Value must be greater than " + schema.exclusiveMinimum + "."],
        ["exclusiveMaximum", value < schema.exclusiveMaximum, "Value must be less than " + schema.exclusiveMaximum + "."]
      ]) {
        if (Object.prototype.hasOwnProperty.call(schema, key) && !test) addError(errors, instancePath, key, message, schemaPath + "/" + key);
      }
      if (Object.prototype.hasOwnProperty.call(schema, "multipleOf")) {
        const quotient = value / schema.multipleOf;
        if (Math.abs(quotient - Math.round(quotient)) > 1e-10) addError(errors, instancePath, "multipleOf", "Value must be a multiple of " + schema.multipleOf + ".", schemaPath + "/multipleOf");
      }
    }

    if (typeof value === "string") {
      const length = Array.from(value).length;
      if (Number.isInteger(schema.minLength) && length < schema.minLength) addError(errors, instancePath, "minLength", "Text must contain at least " + schema.minLength + " characters.", schemaPath + "/minLength");
      if (Number.isInteger(schema.maxLength) && length > schema.maxLength) addError(errors, instancePath, "maxLength", "Text must contain no more than " + schema.maxLength + " characters.", schemaPath + "/maxLength");
      if (typeof schema.pattern === "string") {
        try { if (!new RegExp(schema.pattern, "u").test(value)) addError(errors, instancePath, "pattern", "Text does not match the required pattern.", schemaPath + "/pattern"); }
        catch (error) { addError(errors, instancePath, "pattern", "Pattern could not be evaluated.", schemaPath + "/pattern"); }
      }
    }

    if (Array.isArray(value)) {
      if (Number.isInteger(schema.minItems) && value.length < schema.minItems) addError(errors, instancePath, "minItems", "Array must contain at least " + schema.minItems + " items.", schemaPath + "/minItems");
      if (Number.isInteger(schema.maxItems) && value.length > schema.maxItems) addError(errors, instancePath, "maxItems", "Array must contain no more than " + schema.maxItems + " items.", schemaPath + "/maxItems");
      if (schema.uniqueItems === true) {
        for (let i = 0; i < value.length; i++) {
          for (let j = i + 1; j < value.length; j++) {
            if (jsonEqual(value[i], value[j])) {
              addError(errors, instancePath + "/" + j, "uniqueItems", "Array items must be unique.", schemaPath + "/uniqueItems");
              break;
            }
          }
        }
      }
      if (isObject(schema.items)) {
        value.forEach((item, index) => validateValue(item, schema.items, instancePath + "/" + index, schemaPath + "/items", errors, depth + 1));
      }
    }

    if (isObject(value) && isObject(schema.properties)) {
      if (Array.isArray(schema.required)) {
        for (const key of schema.required) {
          if (!Object.prototype.hasOwnProperty.call(value, key)) {
            addError(errors, instancePath, "required", "Missing required property: " + key + ".", schemaPath + "/required");
          }
        }
      }
      for (const key of Object.keys(value)) {
        if (Object.prototype.hasOwnProperty.call(schema.properties, key)) {
          validateValue(value[key], schema.properties[key], instancePath + "/" + escapePointerSegment(key), schemaPath + "/properties/" + escapePointerSegment(key), errors, depth + 1);
        } else if (schema.additionalProperties === false) {
          addError(errors, instancePath + "/" + escapePointerSegment(key), "additionalProperties", "Additional property is not allowed.", schemaPath + "/additionalProperties");
        } else if (isObject(schema.additionalProperties)) {
          validateValue(value[key], schema.additionalProperties, instancePath + "/" + escapePointerSegment(key), schemaPath + "/additionalProperties", errors, depth + 1);
        }
      }
    }
  }

  function inferType(value) {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    if (isObject(value)) return "object";
    if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
    return typeof value;
  }

  function validate(schemaInput, dataInput) {
    let schema;
    let data;
    try {
      schema = typeof schemaInput === "string" ? JSON.parse(schemaInput) : schemaInput;
    } catch (error) {
      return { valid: false, schemaValid: false, errors: [{ instancePath: "/", schemaPath: "#", keyword: "schemaParse", message: "Schema JSON could not be parsed: " + error.message }] };
    }
    try {
      data = typeof dataInput === "string" ? JSON.parse(dataInput) : dataInput;
    } catch (error) {
      return { valid: false, schemaValid: true, errors: [{ instancePath: "/", schemaPath: "#", keyword: "dataParse", message: "JSON data could not be parsed: " + error.message }] };
    }

    const schemaErrors = [];
    const schemaValid = validateSchemaNode(schema, "#", schemaErrors, 0);
    if (!schemaValid) return { valid: false, schemaValid: false, errors: schemaErrors };

    const errors = [];
    validateValue(data, schema, "", "#", errors, 0);
    return { valid: errors.length === 0, schemaValid: true, errors };
  }

  global.KerlionSchemaValidator = Object.freeze({ validate });
})(typeof window !== "undefined" ? window : globalThis);
