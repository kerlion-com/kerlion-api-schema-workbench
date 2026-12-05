# KERLION API Schema Workbench

A privacy-first browser-based workspace for generating, editing, validating, comparing, and exporting JSON Schemas for API development.

**Status:** Early development. Features are added incrementally and are not yet a production release.

## Repository

- **Project:** KERLION API Schema Workbench
- **Website:** https://www.kerlionvip.com
- **GitHub:** https://github.com/kerlion-com/kerlion-api-schema-workbench
- **License:** MIT

## Current development scope

The first development milestone focuses on the JSON Schema inference engine:

- Generate JSON Schema from one or multiple JSON samples.
- Infer object properties, required fields, arrays, and nested structures.
- Represent mixed value types using `anyOf`.
- Optionally infer string enums and numeric bounds.
- Keep processing local; the inference engine does not send sample data to a server.

The browser interface, schema validation, comparison, and export tools will be added in subsequent milestones after the engine is reviewed and tested.

## Source layout

```text
kerlion-api-schema-workbench/
├── js/
│   └── schema-generator.js
├── tests/
│   └── schema-generator.test.js
├── README.md
└── LICENSE
```

## Run the engine tests

Requires Node.js:

```bash
node tests/schema-generator.test.js
```

## Use the engine

Load `js/schema-generator.js` in a browser, then call:

```js
const schema = KerlionSchemaGenerator.generate([
  { id: 1, name: "Ada", tags: ["developer"] },
  { id: 2, name: "Grace", tags: ["engineer"] }
]);

console.log(schema);
```

Optional settings:

- `requiredFields` (default: `true`): include keys present in every object sample in `required`.
- `additionalProperties` (default: `true`): allow unspecified object properties.
- `inferEnum` (default: `false`): infer small string enums.
- `enumLimit` (default: `20`): maximum unique values before skipping enum inference.
- `includeNumericBounds` (default: `false`): include observed numeric minimum and maximum.
- `title` (default: empty): optional schema title.

Numeric bounds and enum inference describe observed samples only; they are not proof of the full API contract.

## Privacy

The inference engine runs locally and does not perform network requests. Avoid using production secrets or personal data in test fixtures.

## License

MIT. See [LICENSE](LICENSE).
