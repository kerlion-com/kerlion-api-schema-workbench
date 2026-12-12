/* KERLION JSON Schema validator: explicit, dependency-free Draft 2020-12 subset. */
(function (root) {
  "use strict";
  const SUPPORTED = new Set(["$schema","title","description","type","enum","const","properties","required","additionalProperties","items","minItems","maxItems","uniqueItems","minimum","maximum","exclusiveMinimum","exclusiveMaximum","multipleOf","minLength","maxLength","pattern"]);
  const TYPES = new Set(["null","boolean","object","array","number","integer","string"]);
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const pointer = (base,key) => base + "/" + String(key).replace(/~/g,"~0").replace(/\//g,"~1");
  const equal = (a,b) => {
    if (a === b) return true;
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v,i)=>equal(v,b[i]));
    if (typeof a !== "object") return false;
    const ak=Object.keys(a).sort(), bk=Object.keys(b).sort();
    return ak.length===bk.length && ak.every((k,i)=>k===bk[i] && equal(a[k],b[k]));
  };
  function validate(schemaText,dataText) {
    const errors=[];
    let schema,data;
    try { schema=typeof schemaText==="string"?JSON.parse(schemaText):schemaText; }
    catch(e){ return {valid:false,schemaValid:false,errors:[{instancePath:"",keyword:"schema",message:"Invalid schema JSON: "+e.message}]}; }
    try { data=typeof dataText==="string"?JSON.parse(dataText):dataText; }
    catch(e){ return {valid:false,schemaValid:true,errors:[{instancePath:"",keyword:"json",message:"Invalid JSON data: "+e.message}]}; }
    function schemaError(path,keyword,message){ errors.push({instancePath:path,keyword,message}); }
    function inspect(s,path) {
      if (typeof s === "boolean") return;
      if (!s || typeof s !== "object" || Array.isArray(s)) { schemaError(path,"schema","A schema must be an object or boolean."); return; }
      for (const key of Object.keys(s)) {
        if (!SUPPORTED.has(key)) schemaError(path,"unsupportedKeyword","Unsupported keyword: "+key);
      }
      if (s.type !== undefined && !(typeof s.type==="string" ? TYPES.has(s.type) : Array.isArray(s.type) && s.type.length>0 && s.type.every(t=>typeof t==="string" && TYPES.has(t)))) schemaError(path,"type","type must be a supported type or non-empty array of supported types.");
      if (s.required !== undefined && (!Array.isArray(s.required) || !s.required.every(x=>typeof x==="string") || new Set(s.required).size!==s.required.length)) schemaError(path,"required","required must be an array of unique strings.");
      if (s.properties !== undefined && (!s.properties || typeof s.properties!=="object" || Array.isArray(s.properties))) schemaError(path,"properties","properties must be an object.");
      if (s.enum !== undefined && (!Array.isArray(s.enum) || s.enum.length===0)) schemaError(path,"enum","enum must be a non-empty array.");
      for (const k of ["minimum","maximum","exclusiveMinimum","exclusiveMaximum","multipleOf","minLength","maxLength","minItems","maxItems"]) {
        if (s[k] !== undefined && (typeof s[k]!=="number" || !Number.isFinite(s[k]) || (k==="multipleOf" && s[k]<=0) || (["minLength","maxLength","minItems","maxItems"].includes(k) && (!Number.isInteger(s[k]) || s[k]<0)))) schemaError(path,k,k+" has an invalid numeric value.");
      }
      if (s.pattern !== undefined) { if(typeof s.pattern!=="string") schemaError(path,"pattern","pattern must be a string."); else { try { new RegExp(s.pattern); } catch(e){ schemaError(path,"pattern","Invalid regular expression: "+e.message); } } }
      if (s.properties && typeof s.properties==="object") for (const k of Object.keys(s.properties)) inspect(s.properties[k],pointer(path,"properties")+"/"+k.replace(/~/g,"~0").replace(/\//g,"~1"));
      if (own(s,"items")) inspect(s.items,pointer(path,"items"));
      if (s.additionalProperties!==undefined && typeof s.additionalProperties!=="boolean" && (!s.additionalProperties || typeof s.additionalProperties!=="object" || Array.isArray(s.additionalProperties))) schemaError(path,"additionalProperties","additionalProperties must be a boolean or schema.");
      if (s.additionalProperties && typeof s.additionalProperties==="object") inspect(s.additionalProperties,pointer(path,"additionalProperties"));
    }
    inspect(schema,"");
    if(errors.length) return {valid:false,schemaValid:false,errors};
    const typeOk=(v,t)=> t==="null"?v===null:t==="array"?Array.isArray(v):t==="object"?v!==null&&typeof v==="object"&&!Array.isArray(v):t==="integer"?typeof v==="number"&&Number.isInteger(v):t==="number"?typeof v==="number"&&Number.isFinite(v):typeof v===t;
    function check(s,v,path) {
      if(s===true) return;
      if(s===false){errors.push({instancePath:path,keyword:"falseSchema",message:"Value is rejected by the false schema."});return;}
      if(s.type!==undefined){const types=Array.isArray(s.type)?s.type:[s.type];if(!types.some(t=>typeOk(v,t))){errors.push({instancePath:path,keyword:"type",message:"Expected "+types.join(" or ")+". Got "+(v===null?"null":Array.isArray(v)?"array":typeof v)+"."});return;}}
      if(own(s,"const")&&!equal(v,s.const)) errors.push({instancePath:path,keyword:"const",message:"Value does not equal const."});
      if(s.enum&&!s.enum.some(x=>equal(v,x))) errors.push({instancePath:path,keyword:"enum",message:"Value is not one of the allowed enum values."});
      if(typeof v==="number"&&Number.isFinite(v)){
        for(const [k,ok] of [["minimum",v>=s.minimum],["maximum",v<=s.maximum],["exclusiveMinimum",v>s.exclusiveMinimum],["exclusiveMaximum",v<s.exclusiveMaximum],["multipleOf",Math.abs(v/s.multipleOf-Math.round(v/s.multipleOf))<1e-10]]) if(s[k]!==undefined&&!ok) errors.push({instancePath:path,keyword:k,message:"Number violates "+k+"."});
      }
      if(typeof v==="string"){
        const n=Array.from(v).length;
        if(s.minLength!==undefined&&n<s.minLength) errors.push({instancePath:path,keyword:"minLength",message:"String is shorter than minLength."});
        if(s.maxLength!==undefined&&n>s.maxLength) errors.push({instancePath:path,keyword:"maxLength",message:"String is longer than maxLength."});
        if(s.pattern!==undefined&&!new RegExp(s.pattern).test(v)) errors.push({instancePath:path,keyword:"pattern",message:"String does not match pattern."});
      }
      if(Array.isArray(v)){
        if(s.minItems!==undefined&&v.length<s.minItems) errors.push({instancePath:path,keyword:"minItems",message:"Array has too few items."});
        if(s.maxItems!==undefined&&v.length>s.maxItems) errors.push({instancePath:path,keyword:"maxItems",message:"Array has too many items."});
        if(s.uniqueItems){for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)if(equal(v[i],v[j])){errors.push({instancePath:path,keyword:"uniqueItems",message:"Array items must be unique."});i=v.length;break;}}
        if(s.items!==undefined) v.forEach((item,i)=>check(s.items,item,pointer(path,i)));
      }
      if(v!==null&&typeof v==="object"&&!Array.isArray(v)){
        if(Array.isArray(s.required)) for(const k of s.required) if(!own(v,k)) errors.push({instancePath:path,keyword:"required",message:"Missing required property: "+k});
        if(s.properties&&typeof s.properties==="object") for(const k of Object.keys(s.properties)) if(own(v,k)) check(s.properties[k],v[k],pointer(path,k));
        if(s.additionalProperties===false&&s.properties) {
          for(const k of Object.keys(v)) if(!own(s.properties,k)) errors.push({instancePath:pointer(path,k),keyword:"additionalProperties",message:"Additional property is not allowed."});
        } else if(s.additionalProperties&&typeof s.additionalProperties==="object") {
          for(const k of Object.keys(v)) if(!s.properties||!own(s.properties,k)) check(s.additionalProperties,v[k],pointer(path,k));
        }
      }
    }
    check(schema,data,"");
    return {valid:errors.length===0,schemaValid:true,errors};
  }
  root.KerlionSchemaValidator={validate,supportedKeywords:Array.from(SUPPORTED)};
})(typeof window!=="undefined"?window:globalThis);
