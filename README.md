# KERLION API Schema Workbench

<p align="center">
  <img src="assets/kerlion-api-schema-workbench.jpg.jpg" alt="KERLION API Schema Workbench" width="100%">
</p>

A privacy-first, browser-based workspace for generating JSON Schema (Draft 2020-12) from JSON samples. The current version includes a working sample editor, generation options, and schema copy/download actions.

**Project status:** Active development. The browser-based JSON-to-Schema generator and the documented-subset validator are available. Manual schema editing and schema comparison are not currently implemented.

## Repository

- **Project:** KERLION API Schema Workbench
- **Website:** https://www.kerlionvip.com
- **GitHub:** https://github.com/kerlion-com/kerlion-api-schema-workbench
- **Arabic Developer Guide:** [دليل المطورين باللغة العربية](https://www.kerlionvip.com/2026/12/kerlion-api-schema-workbench.html)
- **License:** MIT

## Current features

- Generate JSON Schema from one or more JSON samples.
- Validate JSON data against a documented subset of Draft 2020-12 JSON Schema.
- Add and remove samples, with a maximum of 20 samples per workspace.
- Infer object properties, nested objects, arrays, and required fields.
- Represent mixed value types using `anyOf`.
- Optionally infer string enum values.
- Optionally include observed numeric minimum and maximum values.
- Optionally disallow additional object properties.
- Add an optional schema title.
- Copy the generated schema or download it as `schema.json`.
- Switch between English and Arabic (RTL) interface layouts.
- Switch between dark and light themes.
- Process sample data locally in the browser; the current application does not send samples to a backend.

## Interface

Open `index.html` in a modern browser to use the application. No package installation or build step is required for the current static version.

The interface starts with two example JSON samples. Replace them with your own samples, add more as needed, choose generation options, and select **Generate schema**. Use **Copy** or **Download** to export the generated result.

## Source layout

```text
kerlion-api-schema-workbench/
├── assets/
│   └── favicon.svg
├── js/
│   ├── schema-generator.js
│   └── schema-validator.js
├── tests/
│   ├── schema-generator.test.js
│   └── schema-validator.test.js
├── app.js
├── index.html
├── styles.css
├── README.md
└── LICENSE
```

| File | Purpose |
| --- | --- |
| `index.html` | Browser application structure and interface elements |
| `styles.css` | Responsive layout, dark/light themes, and RTL styling |
| `app.js` | Sample management, interface controls, language switching, and schema export |
| `js/schema-generator.js` | JSON Schema inference engine; safely preserves special JSON property names |
| `js/schema-validator.js` | Dependency-free validator for the documented JSON Schema keyword subset |
| `tests/schema-generator.test.js` | Tests for the schema generator engine |
| `tests/schema-validator.test.js` | Validator behavior and schema-validation tests |
| `tests/app-ui.test.js` | UI interaction tests with a lightweight DOM test double |
| `assets/favicon.svg` | Project favicon |

## Run the tests

The test scripts use Node.js built-in modules and do not require installing test dependencies.

```bash
node tests/schema-generator.test.js
node tests/schema-validator.test.js
node tests/app-ui.test.js
```

## Use the inference engine directly

Load `js/schema-generator.js` in a browser, then call:

```js
const schema = KerlionSchemaGenerator.generate([
  { id: 1, name: "Ada", tags: ["developer"] },
  { id: 2, name: "Grace", tags: ["engineer"] }
]);

console.log(schema);
```

### Generation options

- `requiredFields` (default: `true`): include keys present in every object sample in the `required` array.
- `additionalProperties` (default: `true`): allow unspecified object properties.
- `inferEnum` (default: `false`): infer small string enums.
- `enumLimit` (default: `20`): maximum unique values before skipping enum inference.
- `includeNumericBounds` (default: `false`): include observed numeric minimum and maximum.
- `title` (default: empty): optional schema title.

Example:

```js
const schema = KerlionSchemaGenerator.generate(jsonSamples, {
  requiredFields: true,
  additionalProperties: false,
  inferEnum: true,
  enumLimit: 20,
  includeNumericBounds: true,
  title: "User response"
});
```

Numeric bounds and enum inference describe the supplied samples only. They do not establish the complete API contract, so review the generated schema before using it.

## Validator keyword support

Supported keywords: `$schema`, `title`, `description`, `type`, `enum`, `const`, `properties`, `required`, `additionalProperties`, `items`, `minItems`, `maxItems`, `uniqueItems`, `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, `minLength`, `maxLength`, and `pattern`. Unsupported keywords are reported as schema errors instead of being ignored. Remote `$ref`, composition keywords, formats, conditional schemas, and other unlisted features are not implemented.

## Privacy

The current application and inference engine process sample data in the browser and do not send it to a project backend. As with any local development tool, avoid placing production secrets or personal data in sample fixtures.

## Current limitations

- The responsive CSS includes tablet and narrow-mobile breakpoints; automated tests check the declared breakpoints and key layout rules, but these checks are not a substitute for visual testing in real browsers.
- The validator supports only the keywords listed below; it is not a complete Draft 2020-12 implementation.
- Manual schema editing and schema comparison are not currently available.
- Generated constraints are inferred from the supplied samples and may need manual review for a real API contract.
- JSON property names are treated as data, including prototype-related names such as `__proto__`, `constructor`, and `prototype`.

## License

MIT. See [LICENSE](LICENSE).
