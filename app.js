(function () {
  "use strict";

  const translations = {
    en: {
      eyebrow:"DEVELOPER WORKSPACE",title:"JSON Schema Workbench",
      subtitle:"Turn real JSON examples into a reusable schema. Add multiple samples to discover optional fields and mixed types.",
      samplesTitle:"JSON samples",addSample:"Add sample",optionsTitle:"Generation options",
      requiredFields:"Mark fields present in every sample as required",inferEnum:"Infer enum values from strings",
      numericBounds:"Include observed numeric minimum and maximum",disallowExtra:"Disallow additional object properties",
      schemaTitle:"Schema title (optional)",generate:"Generate schema",reset:"Reset examples",
      outputTitle:"Generated schema",copy:"Copy",download:"Download",
      resultNote:"The schema is inferred from the supplied examples. Review inferred required fields and constraints before using it as an API contract.",
      featureSamples:"Multiple samples",featureSamplesDesc:"Discover optional and varying fields",
      featurePrivate:"Private by design",featurePrivateDesc:"Your JSON stays in this browser",
      featureStandard:"JSON Schema standard",featureStandardDesc:"Draft 2020-12 output",
      footer:"Explore Tools. Share Knowledge. Build Better Solutions.",
      ready:"Ready to generate",generated:"Schema generated successfully",sample:"Sample",
      invalid:"Could not generate schema",copied:"Schema copied",copyFailed:"Could not copy schema",
      addLimit:"You can add up to 20 samples",removeDisabled:"At least one sample is required",
      emptySample:"Sample cannot be empty",resetDone:"Examples reset",
      sampleLimit:"Maximum of 20 samples reached",
      placeholder:"Paste a valid JSON sample here",
      removeSample:"Remove sample",
      homeLabel:"KERLION API Schema Workbench home",
      languageLabel:"Switch language",themeLabel:"Toggle color theme",
      localProcessing:"Local processing",
      workspaceLabel:"Schema generator workspace",
      outputLabel:"Generated JSON Schema",
      downloadFailed:"Could not download schema"
    },
    ar: {
      eyebrow:"مساحة عمل للمطورين",title:"مساحة عمل JSON Schema",
      subtitle:"حوّل أمثلة JSON الفعلية إلى مخطط قابل لإعادة الاستخدام. أضف عدة عينات لاكتشاف الحقول الاختيارية والأنواع المختلفة.",
      samplesTitle:"عينات JSON",addSample:"إضافة عينة",optionsTitle:"خيارات التوليد",
      requiredFields:"اعتبار الحقول الموجودة في جميع العينات حقولًا مطلوبة",inferEnum:"استنتاج قيم Enum من النصوص",
      numericBounds:"إضافة أقل وأعلى قيمة رقمية تمت ملاحظتها",disallowExtra:"منع خصائص الكائنات الإضافية",
      schemaTitle:"عنوان المخطط (اختياري)",generate:"إنشاء Schema",reset:"استعادة الأمثلة",
      outputTitle:"المخطط الناتج",copy:"نسخ",download:"تنزيل",
      resultNote:"يتم استنتاج المخطط من الأمثلة المدخلة. راجع الحقول المطلوبة والقيود المستنتجة قبل استخدامه كعقد API.",
      featureSamples:"عينات متعددة",featureSamplesDesc:"اكتشاف الحقول الاختيارية والمتغيرة",
      featurePrivate:"الخصوصية أولًا",featurePrivateDesc:"بيانات JSON تظل داخل المتصفح",
      featureStandard:"معيار JSON Schema",featureStandardDesc:"مخرجات Draft 2020-12",
      footer:"اكتشف الأدوات. شارك المعرفة. ابنِ حلولًا أفضل.",
      ready:"جاهز لإنشاء المخطط",generated:"تم إنشاء المخطط بنجاح",sample:"العينة",
      invalid:"تعذر إنشاء المخطط",copied:"تم نسخ المخطط",copyFailed:"تعذر نسخ المخطط",
      addLimit:"يمكنك إضافة 20 عينة كحد أقصى",removeDisabled:"يجب الاحتفاظ بعينة واحدة على الأقل",
      emptySample:"لا يمكن ترك العينة فارغة",resetDone:"تمت استعادة الأمثلة",
      sampleLimit:"تم الوصول إلى الحد الأقصى وهو 20 عينة",
      placeholder:"أدخل عينة JSON صحيحة هنا",
      removeSample:"حذف العينة",
      homeLabel:"العودة إلى مساحة عمل KERLION API Schema Workbench",
      languageLabel:"تغيير اللغة",themeLabel:"تغيير المظهر",
      localProcessing:"المعالجة محليًا",
      workspaceLabel:"مساحة عمل إنشاء Schema",
      outputLabel:"مخطط JSON الناتج",
      downloadFailed:"تعذر تنزيل المخطط"
    }
  };

  const sampleList = document.getElementById("sampleList");
  const template = document.getElementById("sampleTemplate");
  const output = document.getElementById("schemaOutput");
  const status = document.getElementById("outputStatus");
  const copyButton = document.getElementById("copyButton");
  const downloadButton = document.getElementById("downloadButton");\n  const validatorSchema = document.getElementById("validatorSchema");\n  const validatorData = document.getElementById("validatorData");\n  const validatorStatus = document.getElementById("validatorStatus");\n  const validatorResults = document.getElementById("validatorResults");
  const MAX_SAMPLES = 20;
  let language = "en";
  let lastSchema = "";
  let lastStatusKey = "ready";
  let lastStatusMessage = "";
  let lastStatusKind = "";

  const exampleSamples = [
    { id: 101, name: "Ada Lovelace", email: "ada@example.com", active: true, roles: ["admin", "editor"], profile: { city: "London" } },
    { id: 102, name: "Grace Hopper", email: "grace@example.com", active: false, roles: ["admin"], profile: { city: "New York", department: "Engineering" } }
  ];

  function t(key) { return translations[language][key] || key; }
  function setStatus(message, kind, key) {
    lastStatusMessage = message;
    lastStatusKind = kind || "";
    lastStatusKey = key || "";
    status.textContent = message;
    status.className = "status-text" + (lastStatusKind ? " " + lastStatusKind : "");
  }

  function invalidateSchema() {
    lastSchema = "";
    copyButton.disabled = true;
    downloadButton.disabled = true;
  }

  function showStatus() {
    setStatus(lastStatusKey ? t(lastStatusKey) : lastStatusMessage, lastStatusKind, lastStatusKey);
  }

  function addSample(value, focus) {
    if (sampleList.children.length >= MAX_SAMPLES) {
      setStatus(t("sampleLimit"), "error", "sampleLimit");
      return;
    }
    const fragment = template.content.cloneNode(true);
    const card = fragment.querySelector(".sample-card");
    const textarea = fragment.querySelector(".sample-input");
    const remove = fragment.querySelector(".remove-sample");
    textarea.value = value || "";
    textarea.placeholder = t("placeholder");
    remove.setAttribute("aria-label", t("removeSample"));
    remove.title = t("removeSample");
    card.querySelector(".sample-label").textContent = t("sample") + " " + (sampleList.children.length + 1);
    remove.addEventListener("click", () => {
      if (sampleList.children.length <= 1) {
        setStatus(t("removeDisabled"), "error");
        return;
      }
      card.remove();
      renumberSamples();
      invalidateSchema();
      setStatus(t("ready"), "", "ready");
    });
    sampleList.appendChild(fragment);
    renumberSamples();
    invalidateSchema();
    setStatus(t("ready"), "", "ready");
    if (focus) textarea.focus();
  }

  function renumberSamples() {
    Array.from(sampleList.children).forEach((card, index) => {
      card.querySelector(".sample-label").textContent = t("sample") + " " + (index + 1);
      card.querySelector(".remove-sample").disabled = sampleList.children.length === 1;
    });
  }

  function refreshLanguage() {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.querySelector(".privacy").lastChild.textContent = " " + t("localProcessing");
    document.querySelector(".brand").setAttribute("aria-label", t("homeLabel"));
    document.getElementById("languageToggle").setAttribute("aria-label", t("languageLabel"));
    document.getElementById("themeToggle").setAttribute("aria-label", t("themeLabel"));
    document.querySelector(".workspace").setAttribute("aria-label", t("workspaceLabel"));
    document.querySelector(".code-output").setAttribute("aria-label", t("outputLabel"));
    document.getElementById("schemaTitle").placeholder = language === "ar" ? "مثال: استجابة المستخدم" : "e.g. User response";\n    validatorSchema.placeholder = language === "ar" ? "أدخل JSON Schema هنا" : "Paste your JSON Schema here";\n    validatorData.placeholder = language === "ar" ? "أدخل بيانات JSON هنا" : "Paste JSON data here";
    document.querySelectorAll("[data-i18n]").forEach(element => {
      const key = element.dataset.i18n;
      if (translations[language][key]) element.textContent = t(key);
    });
    document.getElementById("languageToggle").textContent = language === "en" ? "العربية" : "English";
    renumberSamples();
    showStatus();
  }

  function generateSchema() {
    try {
      const textSamples = Array.from(sampleList.querySelectorAll(".sample-input")).map((textarea, index) => {
        const value = textarea.value.trim();
        if (!value) throw new Error(t("sample") + " " + (index + 1) + ": " + t("emptySample"));
        return value;
      });
      const schema = window.KerlionSchemaGenerator.generate(textSamples, {
        requiredFields: document.getElementById("requiredFields").checked,
        inferEnum: document.getElementById("inferEnum").checked,
        includeNumericBounds: document.getElementById("numericBounds").checked,
        additionalProperties: !document.getElementById("disallowExtra").checked,
        title: document.getElementById("schemaTitle").value.trim()
      });
      lastSchema = JSON.stringify(schema, null, 2);
      output.textContent = lastSchema;
      copyButton.disabled = false;
      downloadButton.disabled = false;
      setStatus(t("generated"), "success", "generated");
    } catch (error) {
      invalidateSchema();
      output.textContent = t("invalid");
      setStatus(error.message || t("invalid"), "error");
    }
  }

  async function copySchema() {
    if (!lastSchema) return;
    try {
      await navigator.clipboard.writeText(lastSchema);
      setStatus(t("copied"), "success", "copied");
    } catch (error) {
      setStatus(t("copyFailed"), "error", "copyFailed");
    }
  }

  function downloadSchema() {
    if (!lastSchema) return;
    const blob = new Blob([lastSchema + "\n"], { type: "application/schema+json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "schema.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderValidation(result) {\n    validatorResults.replaceChildren();\n    if (result.valid) {\n      validatorStatus.textContent = t("validatorValid");\n      validatorStatus.className = "validator-status success";\n      return;\n    }\n    validatorStatus.textContent = result.schemaValid ? t("validatorInvalid") : t("validatorSchemaInvalid");\n    validatorStatus.className = "validator-status error";\n    const heading = document.createElement("strong");\n    heading.textContent = t("validatorResults");\n    validatorResults.appendChild(heading);\n    const list = document.createElement("ul");\n    result.errors.forEach(error => {\n      const item = document.createElement("li");\n      const path = document.createElement("code");\n      path.textContent = error.instancePath || "/";\n      const message = document.createElement("span");\n      message.textContent = " [" + error.keyword + "] " + error.message;\n      item.appendChild(path);\n      item.appendChild(message);\n      list.appendChild(item);\n    });\n    validatorResults.appendChild(list);\n  }\n\n  function runValidation() {\n    const result = window.KerlionSchemaValidator.validate(validatorSchema.value, validatorData.value);\n    renderValidation(result);\n  }\n\n  function loadValidatorExample() {\n    validatorSchema.value = JSON.stringify({\n      "$schema": "https://json-schema.org/draft/2020-12/schema",\n      "type": "object",\n      "required": ["id", "email"],\n      "properties": {\n        "id": { "type": "integer", "minimum": 1 },\n        "email": { "type": "string", "minLength": 5, "pattern": "^[^\\\\s@]+@[^\\\\s@]+\\\\.[^\\\\s@]+$" },\n        "role": { "type": "string", "enum": ["admin", "user"] }\n      },\n      "additionalProperties": false\n    }, null, 2);\n    validatorData.value = JSON.stringify({ id: 12, email: "dev@example.com", role: "admin" }, null, 2);\n    validatorStatus.textContent = t("validatorReady");\n    validatorStatus.className = "validator-status";\n    validatorResults.replaceChildren();\n  }\n\n  validatorSchema.addEventListener("input", () => {\n    validatorStatus.textContent = t("validatorReady");\n    validatorStatus.className = "validator-status";\n    validatorResults.replaceChildren();\n  });\n  validatorData.addEventListener("input", () => {\n    validatorStatus.textContent = t("validatorReady");\n    validatorStatus.className = "validator-status";\n    validatorResults.replaceChildren();\n  });\n  document.getElementById("validateButton").addEventListener("click", runValidation);\n  document.getElementById("validatorExampleButton").addEventListener("click", loadValidatorExample);\n\n  function resetSamples() {
    sampleList.replaceChildren();
    invalidateSchema();
    exampleSamples.forEach(sample => addSample(JSON.stringify(sample, null, 2)));
    invalidateSchema();
    output.textContent = '{\n  "$schema": "https://json-schema.org/draft/2020-12/schema"\n}';
    setStatus(t("resetDone"), "", "resetDone");
  }

  document.getElementById("addSample").addEventListener("click", () => addSample("", true));
  document.getElementById("generateButton").addEventListener("click", generateSchema);

  sampleList.addEventListener("input", event => {
    if (!event.target.matches(".sample-input")) return;
    invalidateSchema();
    setStatus(t("ready"), "", "ready");
  });

  document.querySelector(".options").addEventListener("change", event => {
    if (!event.target.matches("input")) return;
    invalidateSchema();
    setStatus(t("ready"), "", "ready");
  });

  document.getElementById("schemaTitle").addEventListener("input", () => {
    invalidateSchema();
    setStatus(t("ready"), "", "ready");
  });
  document.getElementById("copyButton").addEventListener("click", copySchema);
  document.getElementById("downloadButton").addEventListener("click", downloadSchema);
  document.getElementById("resetButton").addEventListener("click", resetSamples);
  document.getElementById("languageToggle").addEventListener("click", () => {
    language = language === "en" ? "ar" : "en";
    refreshLanguage();
  });
  document.getElementById("themeToggle").addEventListener("click", () => {
    document.body.classList.toggle("light");
    document.getElementById("themeToggle").textContent = document.body.classList.contains("light") ? "☾" : "☼";
  });

  resetSamples();
  refreshLanguage();
})();
