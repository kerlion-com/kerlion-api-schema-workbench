"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const context={window:{}};vm.createContext(context);
vm.runInContext(fs.readFileSync(require("node:path").join(__dirname,"../js/schema-validator.js"),"utf8"),context);
const validate=context.window.KerlionSchemaValidator.validate;
const cases=[
["valid object",{"type":"object","required":["id"],"properties":{"id":{"type":"integer","minimum":1}}},{id:3},true],
["required",{"type":"object","required":["id"]},{},false],
["type",{"type":"string"},2,false],
["enum",{"enum":["a","b"]},"c",false],
["const",{"const":{"a":1}},{"a":2},false],
["additional properties",{"type":"object","properties":{"x":{"type":"number"}},"additionalProperties":false},{x:1,y:2},false],
["additional properties without properties map",{"type":"object","additionalProperties":false},{x:1},false],
["array bounds",{"type":"array","minItems":2,"maxItems":3},[1],false],
["unique items",{"type":"array","uniqueItems":true},[1,1],false],
["numeric bounds",{"type":"number","exclusiveMinimum":2},2,false],
["multipleOf",{"type":"number","multipleOf":3},4,false],
["string length",{"type":"string","minLength":2},"x",false],
["pattern",{"type":"string","pattern":"^[A-Z]+$"},"abc",false],
["nested path",{"type":"object","properties":{"a/b":{"type":"string"}}},{"a/b":4},false],
["unsupported keyword",{"type":"object","properties":{"x":{"format":"email"}}},{x:"a"},false],
["invalid schema",{"type":"array","minItems":-1},[],false],
["invalid data JSON",{"type":"object"},"{",false],
["boolean false schema",false,1,false],
["prototype-like property",{"type":"object","properties":{"__proto__":{"type":"string"}}},{"__proto__":"safe"},true]
];
for(const [name,schema,data,expected] of cases){const result=validate(schema,data);assert.equal(result.valid,expected,name);if(name==="unsupported keyword")assert.equal(result.schemaValid,false);}
assert.equal(validate({"type":"object","properties":{"a/b":{"type":"number"}}},{"a/b":"x"}).errors[0].instancePath,"/a~1b");
console.log("PASS "+cases.length+" schema validator cases");
