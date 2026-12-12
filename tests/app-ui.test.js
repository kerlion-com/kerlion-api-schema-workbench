/* Browser UI integration tests with a small DOM test double. */
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const appSource = fs.readFileSync(path.join(root, "app.js"), "utf8");
const engineSource = fs.readFileSync(path.join(root, "js/schema-generator.js"), "utf8");
const validatorSource = fs.readFileSync(path.join(root, "js/schema-validator.js"), "utf8");
const stylesSource = fs.readFileSync(path.join(root, "styles.css"), "utf8");

class ClassList {
  constructor() { this.values = new Set(); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
  toggle(value) {
    if (this.values.has(value)) { this.values.delete(value); return false; }
    this.values.add(value); return true;
  }
}

class Element {
  constructor(tagName, id) {
    this.tagName = tagName.toUpperCase();
    this.id = id || "";
    this.children = [];
    this.parentNode = null;
    this.listeners = {};
    this.attributes = {};
    this.dataset = {};
    this.classList = new ClassList();
    this.className = "";
    this.textContent = "";
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.placeholder = "";
    this.title = "";
    this.download = "";
    this.href = "";
    this.lastChild = null;
  }
  appendChild(child) {
    if (child instanceof DocumentFragment) {
      const nodes = [...child.children];
      for (const node of nodes) this.appendChild(node);
      child.children = [];
      child.lastChild = null;
      return child;
    }
    if (child.parentNode) child.remove();
    child.parentNode = this;
    this.children.push(child);
    this.lastChild = this.children[this.children.length - 1] || null;
    return child;
  }
  remove() {
    if (!this.parentNode) return;
    const siblings = this.parentNode.children;
    const index = siblings.indexOf(this);
    if (index >= 0) siblings.splice(index, 1);
    this.parentNode.lastChild = siblings[siblings.length - 1] || null;
    this.parentNode = null;
  }
  replaceChildren(...children) {
    for (const child of this.children) child.parentNode = null;
    this.children = [];
    this.lastChild = null;
    for (const child of children) this.appendChild(child);
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(type, callback) {
    (this.listeners[type] ||= []).push(callback);
  }
  dispatch(type, target = this) {
    const event = { type, target, currentTarget: this };
    for (const callback of this.listeners[type] || []) callback(event);
  }
  click() { this.dispatch("click"); }
  focus() { this.focused = true; }
  matches(selector) {
    if (selector.startsWith(".")) return this.className.split(/\s+/).includes(selector.slice(1));
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }
  querySelector(selector) {
    for (const child of this.children) {
      if (child.matches(selector)) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }
  querySelectorAll(selector) {
    const result = [];
    for (const child of this.children) {
      if (child.matches(selector)) result.push(child);
      result.push(...child.querySelectorAll(selector));
    }
    return result;
  }
}

class DocumentFragment extends Element {
  constructor() { super("#fragment"); }
  cloneNode(deep) {
    const copy = new DocumentFragment();
    if (deep) for (const child of this.children) copy.appendChild(cloneElement(child));
    return copy;
  }
}

function cloneElement(source) {
  const copy = new Element(source.tagName, source.id);
  copy.className = source.className;
  copy.textContent = source.textContent;
  copy.value = source.value;
  copy.checked = source.checked;
  copy.disabled = source.disabled;
  copy.placeholder = source.placeholder;
  copy.title = source.title;
  copy.dataset = { ...source.dataset };
  copy.attributes = { ...source.attributes };
  for (const child of source.children) copy.appendChild(cloneElement(child));
  return copy;
}

class FakeDocument {
  constructor() {
    this.elements = {};
    this.html = new Element("html");
    this.documentElement = this.html;
    this.body = new Element("body");
    this.html.appendChild(this.body);
    this.options = new Element("div"); this.options.className = "options";
    this.privacy = new Element("span"); this.privacy.appendChild(new Element("span"));
    this.privacy.appendChild(new Element("#text"));
    this.brand = new Element("a");
    this.workspace = new Element("section");
    this.codeOutput = new Element("pre");
    this.sampleList = new Element("div", "sampleList");
    this.elements.sampleList = this.sampleList;
    this.template = new Element("template");
    const card = new Element("article"); card.className = "sample-card";
    const label = new Element("label"); label.className = "sample-label";
    const remove = new Element("button"); remove.className = "icon-button remove-sample";
    const textarea = new Element("textarea"); textarea.className = "sample-input";
    card.appendChild(label); card.appendChild(remove); card.appendChild(textarea);
    this.template.content = new DocumentFragment(); this.template.content.appendChild(card);
    this.elements.sampleTemplate = this.template;
    this.body.appendChild(this.privacy);
    this.body.appendChild(this.brand);
    this.body.appendChild(this.workspace);
    this.body.appendChild(this.sampleList);
    this.body.appendChild(this.options);
    this.body.appendChild(this.codeOutput);
    for (const id of ["languageToggle","themeToggle","schemaOutput","outputStatus",
      "copyButton","downloadButton","addSample","generateButton","resetButton",
      "requiredFields","inferEnum","numericBounds","disallowExtra","schemaTitle",
      "validatorSchema","validatorData","validatorStatus","validatorResults","validateButton","validatorExampleButton"]) {
      const element = new Element(id === "schemaTitle" ? "input" : "button", id);
      this.elements[id] = element;
      this.body.appendChild(element);
    }
    this.elements.validatorSchema = new Element("textarea", "validatorSchema");
    this.elements.validatorData = new Element("textarea", "validatorData");
    this.elements.validatorStatus.className = "validator-status";
    this.elements.validatorResults.className = "validator-results";
    this.elements.requiredFields.checked = true;
    this.elements.copyButton.disabled = true;
    this.elements.downloadButton.disabled = true;
    this.elements.schemaOutput = this.elements.schemaOutput;
    this.elements.outputStatus.className = "status-text";
    this.allI18n = [];
  }
  getElementById(id) { return this.elements[id] || null; }
  querySelector(selector) {
    return ({
      ".privacy": this.privacy,
      ".brand": this.brand,
      ".workspace": this.workspace,
      ".code-output": this.codeOutput,
      ".options": this.options
    })[selector] || null;
  }
  querySelectorAll(selector) {
    return selector === "[data-i18n]" ? this.allI18n : [];
  }
  createElement(tag) { return new Element(tag); }
}

function createHarness() {
  const document = new FakeDocument();
  const timers = [];
  const revoked = [];
  const downloads = [];
  const clipboard = { value: "", async writeText(value) { this.value = value; } };
  const URL = {
    createObjectURL(blob) { const url = "blob:test-" + (downloads.length + 1); downloads.push({ blob, url }); return url; },
    revokeObjectURL(url) { revoked.push(url); }
  };
  const window = {
    document,
    URL,
    setTimeout(callback) { timers.push(callback); return timers.length; },
    KerlionSchemaGenerator: null
  };
  const context = {
    window, document, navigator: { clipboard },
    URL, Blob, console
  };
  vm.createContext(context);
  vm.runInContext(engineSource, context);
  vm.runInContext(validatorSource, context);
  vm.runInContext(appSource, context);
  return { document, window, context, clipboard, downloads, timers, revoked };
}

function test(name, callback) {
  try { callback(); console.log("PASS " + name); }
  catch (error) { console.error("FAIL " + name); throw error; }
}


test("responsive stylesheet includes tablet and mobile breakpoints", () => {
  assert.match(stylesSource, /@media\s*\(max-width:\s*850px\)/);
  assert.match(stylesSource, /@media\s*\(max-width:\s*560px\)/);
  assert.match(stylesSource, /@media\s*\(max-width:\s*420px\)/);
  assert.match(stylesSource, /grid-template-columns:\s*1fr/);
  assert.match(stylesSource, /\.toolbar-actions\s*\{\s*width:\s*100%/);
  assert.match(stylesSource, /prefers-reduced-motion:\s*reduce/);
});

test("initializes two example samples and disables exports", () => {
  const h = createHarness();
  assert.equal(h.document.sampleList.children.length, 2);
  assert.equal(h.document.elements.copyButton.disabled, true);
  assert.equal(h.document.elements.downloadButton.disabled, true);
});

test("generates schema from the sample editors", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  const schema = JSON.parse(h.document.elements.schemaOutput.textContent);
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.type, "object");
  assert.equal(h.document.elements.copyButton.disabled, false);
  assert.equal(h.document.elements.downloadButton.disabled, false);
});

test("adding a sample invalidates an existing schema", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  h.document.elements.addSample.click();
  assert.equal(h.document.sampleList.children.length, 3);
  assert.equal(h.document.elements.copyButton.disabled, true);
  assert.equal(h.document.elements.downloadButton.disabled, true);
});

test("removing a sample keeps at least one sample", () => {
  const h = createHarness();
  const firstRemove = h.document.sampleList.children[0].querySelector(".remove-sample");
  firstRemove.click();
  assert.equal(h.document.sampleList.children.length, 1);
  assert.equal(h.document.sampleList.children[0].querySelector(".remove-sample").disabled, true);
});

test("editing sample data invalidates prior output", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  const input = h.document.sampleList.children[0].querySelector(".sample-input");
  input.value = '{"id":99}';
  h.document.sampleList.dispatch("input", input);
  assert.equal(h.document.elements.copyButton.disabled, true);
  assert.equal(h.document.elements.downloadButton.disabled, true);
});

test("changing a generation option invalidates prior output", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  const option = new Element("input");
  h.document.options.dispatch("change", option);
  assert.equal(h.document.elements.copyButton.disabled, true);
  assert.equal(h.document.elements.downloadButton.disabled, true);
});

test("invalid JSON does not leave an exportable stale schema", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  const input = h.document.sampleList.children[0].querySelector(".sample-input");
  input.value = "{invalid";
  h.document.elements.generateButton.click();
  assert.equal(h.document.elements.copyButton.disabled, true);
  assert.equal(h.document.elements.downloadButton.disabled, true);
  assert.match(h.document.elements.outputStatus.textContent, /Sample 1/);
});

test("reset restores the two examples and clears output", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  h.document.elements.resetButton.click();
  assert.equal(h.document.sampleList.children.length, 2);
  assert.equal(h.document.elements.copyButton.disabled, true);
  assert.equal(h.document.elements.downloadButton.disabled, true);
  assert.match(h.document.elements.outputStatus.textContent, /Examples reset/);
});

test("language toggle updates document direction and preserves status meaning", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  h.document.elements.languageToggle.click();
  assert.equal(h.document.html.lang, "ar");
  assert.equal(h.document.html.dir, "rtl");
  assert.match(h.document.elements.outputStatus.textContent, /تم إنشاء المخطط/);
});

test("validator example loads and validates successfully", () => {
  const h = createHarness();
  h.document.elements.validatorExampleButton.click();
  h.document.elements.validateButton.click();
  assert.match(h.document.elements.validatorStatus.textContent, /Valid/);
});

test("validator reports invalid JSON data", () => {
  const h = createHarness();
  h.document.elements.validatorSchema.value = '{"type":"object"}';
  h.document.elements.validatorData.value = "{invalid";
  h.document.elements.validateButton.click();
  assert.match(h.document.elements.validatorStatus.textContent, /invalid/i);
});

test("theme toggle switches the light class", () => {
  const h = createHarness();
  h.document.elements.themeToggle.click();
  assert.equal(h.document.body.classList.contains("light"), true);
  h.document.elements.themeToggle.click();
  assert.equal(h.document.body.classList.contains("light"), false);
});

test("copy action writes the generated schema to the clipboard", async () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  await h.document.elements.copyButton.click();
  assert.match(h.clipboard.value, /\$schema/);
});

test("download action creates a schema JSON blob and defers URL cleanup", () => {
  const h = createHarness();
  h.document.elements.generateButton.click();
  h.document.elements.downloadButton.click();
  assert.equal(h.downloads.length, 1);
  assert.equal(h.downloads[0].blob.type, "application/schema+json;charset=utf-8");
  assert.equal(h.timers.length, 1);
  assert.equal(h.revoked.length, 0);
  h.timers[0]();
  assert.equal(h.revoked.length, 1);
});

(async () => {
  // Run async tests explicitly so the process exits non-zero on rejection.
  await testAsync();
})().catch(error => { console.error(error); process.exitCode = 1; });

async function testAsync() {
  const h = createHarness();
  h.document.elements.generateButton.click();
  await h.document.elements.copyButton.click();
  assert.match(h.clipboard.value, /\$schema/);
  console.log("PASS copy action writes generated schema to clipboard");
}
