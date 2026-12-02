/* ============================================================
   xxzraus Studio — калькулятор проекта
   ============================================================ */

(function () {
  "use strict";

  const root = document.querySelector("[data-calculator]");
  if (!root) return;

  const CALC = window.CALC;
  const UI = window.XXZRAUS_UI || {};
  const formatPrice = UI.formatPrice || ((value) => `${value} ₽`);
  const toast = UI.toast || (() => {});
  const copyText = UI.copyText || (async () => false);

  const STORAGE_KEY = "xxzraus-calc-v1";
  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

  const defaults = {
    step: 1,
    type: "landing",
    niche: "beauty",
    design: "premium",
    volume: "4-6",
    urgency: "normal",
    features: [],
    name: "",
    comment: "",
    customNiche: "",
  };

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaults };
      const saved = JSON.parse(raw);
      return {
        ...defaults,
        ...saved,
        features: Array.isArray(saved.features) ? saved.features : [],
      };
    } catch (error) {
      return { ...defaults };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* localStorage can be unavailable on file:// */
    }
  }

  function find(list, id) {
    return (list || []).find((item) => item.id === id) || (list || [])[0];
  }

  function currentType() {
    return find(CALC.types, state.type);
  }

  function currentDesign() {
    return find(CALC.designs, state.design);
  }

  function currentVolume() {
    return find(CALC.volumes, state.volume);
  }

  function currentUrgency() {
    return find(CALC.urgency, state.urgency);
  }

  function selectedFeatures() {
    return (CALC.features || []).filter((feature) =>
      state.features.includes(feature.id)
    );
  }

  function currentNiche() {
    return find(CALC.niches, state.niche);
  }

  function nicheLabel() {
    if (state.niche === "other" && String(state.customNiche || "").trim()) {
      return String(state.customNiche).trim();
    }
    return currentNiche().label;
  }

  function unitForType(type) {
    if (!type) return "страниц";
    if (type.id === "bot") return "сценариев";
    if (type.id === "webapp" || type.id === "invite") return "экранов";
    return "страниц";
  }

  function roundHundred(value) {
    return Math.round(value / 100) * 100;
  }

  function calculate() {
    const type = currentType();
    const design = currentDesign();
    const volume = currentVolume();
    const urgency = currentUrgency();
    const features = selectedFeatures();

    let subtotal = type.base + design.price + volume.price;
    features.forEach((feature) => {
      subtotal += feature.price;
    });

    const rush =
      urgency.id === "urgent" ? roundHundred(subtotal * (urgency.multiplier - 1)) : 0;
    const total = roundHundred(subtotal + rush);

    let days =
      type.days + design.days + volume.days +
      features.reduce((sum, feature) => sum + feature.days, 0);

    if (urgency.id === "urgent") {
      days = Math.max(2, Math.ceil(days * urgency.daysMultiplier));
    }

    return {
      type,
      design,
      volume,
      urgency,
      features,
      niche: currentNiche(),
      nicheLabel: nicheLabel(),
      subtotal,
      rush,
      total,
      days,
    };
  }

  function pluralDays(value) {
    const n = Math.abs(value) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return "дней";
    if (n1 === 1) return "день";
    if (n1 >= 2 && n1 <= 4) return "дня";
    return "дней";
  }

  /* ---------- render controls ---------- */

  function typeChoices() {
    const host = $("#type-choices");
    if (!host) return;
    host.innerHTML = CALC.types
      .map(
        (type) => `
        <button class="choice" type="button" data-group="type" data-value="${type.id}"
          aria-pressed="${state.type === type.id ? "true" : "false"}">
          <span class="choice-name">${type.label}</span>
          <span class="choice-desc">${type.desc}</span>
          <span class="choice-price">от ${formatPrice(type.base)}</span>
        </button>`
      )
      .join("");
    syncSelected();
  }

  function nicheChips() {
    const host = $("#niche-choices");
    if (!host) return;
    host.innerHTML = CALC.niches
      .map(
        (niche) => `
        <button class="chip" type="button" data-group="niche" data-value="${niche.id}"
          aria-pressed="${state.niche === niche.id ? "true" : "false"}">${niche.label}</button>`
      )
      .join("");
    syncSelected();
  }

  function designChoices() {
    const host = $("#design-choices");
    if (!host) return;
    host.innerHTML = CALC.designs
      .map(
        (design) => `
        <button class="choice" type="button" data-group="design" data-value="${design.id}"
          aria-pressed="${state.design === design.id ? "true" : "false"}">
          <span class="choice-name">${design.label}</span>
          <span class="choice-desc">${design.desc}</span>
          <span class="choice-price">${
            design.price ? "+ " + formatPrice(design.price) : "без доплаты"
          }</span>
        </button>`
      )
      .join("");
    syncSelected();
  }

  function volumeChoices() {
    const host = $("#volume-choices");
    if (!host) return;
    const unit = unitForType(currentType());
    host.innerHTML = CALC.volumes
      .map(
        (volume) => `
        <button class="choice" type="button" data-group="volume" data-value="${volume.id}"
          aria-pressed="${state.volume === volume.id ? "true" : "false"}">
          <span class="choice-name">${volume.label}</span>
          <span class="choice-desc">${unit}</span>
          <span class="choice-price">${
            volume.price ? "+ " + formatPrice(volume.price) : "включено"
          }</span>
        </button>`
      )
      .join("");
    syncSelected();
  }

  function featureChoices() {
    const host = $("#feature-choices");
    if (!host) return;
    host.innerHTML = CALC.features
      .map(
        (feature) => `
        <label class="feature">
          <input type="checkbox" value="${feature.id}" data-feature="${feature.id}"
            ${state.features.includes(feature.id) ? "checked" : ""}>
          <span class="feature-box" aria-hidden="true"></span>
          <span class="feature-text">
            <strong>${feature.label}</strong>
            <span>${feature.desc}</span>
          </span>
          <span class="feature-price${
            feature.price ? "" : " is-free"
          }">${feature.price ? "+" + formatPrice(feature.price) : "бесплатно"}</span>
        </label>`
      )
      .join("");
  }

  function urgencyChoices() {
    const host = $("#urgency-choices");
    if (!host) return;
    host.innerHTML = CALC.urgency
      .map(
        (urgency) => `
        <button class="urgency" type="button" data-group="urgency" data-value="${urgency.id}"
          aria-pressed="${state.urgency === urgency.id ? "true" : "false"}">
          <span>
            <strong>${urgency.label}</strong>
            <span>${urgency.desc}</span>
          </span>
          <b>${urgency.id === "urgent" ? "+30%" : "базовый"}</b>
        </button>`
      )
      .join("");
    syncSelected();
  }

  function syncSelected() {
    $$("[data-group]", root).forEach((button) => {
      const active = state[button.dataset.group] === button.dataset.value;
      button.classList.toggle("is-selected", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    syncCustomNiche();
  }

  function syncCustomNiche(focus) {
    const wrap = $("#custom-niche-wrap");
    const input = $("#custom-niche");
    if (!wrap || !input) return;
    const show = state.niche === "other";
    wrap.hidden = !show;
    if (show) {
      input.value = state.customNiche || "";
      if (focus) setTimeout(() => input.focus({ preventScroll: true }), 60);
    }
  }

  /* ---------- summary ---------- */

  function summaryRows(data) {
    const rows = [
      ["Формат", data.type.label],
      ["Тематика", data.nicheLabel],
      ["Дизайн", data.design.label],
      ["Объём", `${data.volume.label} ${unitForType(data.type)}`],
    ];

    if (data.features.length) {
      rows.push(["Дополнительно", data.features.map((f) => f.price ? f.label : `${f.label} (бесплатно)`).join(", ")]);
    }

    if (data.urgency.id === "urgent") {
      rows.push(["Срок", "Срочно, +30% к смете"]);
    }

    return rows;
  }

  function priceRows(data) {
    const rows = [
      ["База", data.type.base],
      ["Дизайн", data.design.price],
      ["Объём", data.volume.price],
      [
        "Дополнения",
        data.features.reduce((sum, feature) => sum + feature.price, 0),
      ],
      ["Срочность", data.rush],
    ];

    return rows
      .filter((row) => row[1] > 0)
      .map(
        (row) =>
          `<div class="summary-row"><span>${row[0]}</span><span>${formatPrice(
            row[1]
          )}</span></div>`
      )
      .join("");
  }

  function updateSummary() {
    const data = calculate();
    const priceNode = $("#summary-price");
    const termNode = $("#summary-term");
    const listNode = $("#summary-list");
    const infoNode = $("#summary-fields-info");
    const liveNode = $("#calc-live-total");

    if (priceNode) {
      priceNode.innerHTML = `${formatPrice(data.total)} <small>ориентир</small>`;
    }

    if (termNode) {
      termNode.innerHTML = `<b>~${data.days} ${pluralDays(
        data.days
      )}</b> · финальный срок — после обсуждения ТЗ`;
    }

    if (listNode) {
      listNode.innerHTML =
        summaryRows(data)
          .map(
            (row) =>
              `<div class="summary-row"><span>${row[0]}</span><span>${row[1]}</span></div>`
          )
          .join("") +
        priceRows(data) +
        `<div class="summary-row summary-row--total"><span>Итого</span><span>${formatPrice(
          data.total
        )}</span></div>`;
    }

    if (infoNode) {
      infoNode.textContent = `${data.type.label} · ${data.nicheLabel} · ~${data.days} ${pluralDays(
        data.days
      )}`;
    }

    if (liveNode) {
      liveNode.textContent = formatPrice(data.total);
    }

    $$("#volume-choices .choice-desc").forEach((node) => {
      node.textContent = unitForType(data.type);
    });

    const unitLabel = $("#volume-unit-label");
    if (unitLabel) {
      unitLabel.textContent =
        data.type.id === "bot"
          ? "Сценарии"
          : data.type.id === "webapp" || data.type.id === "invite"
          ? "Экраны"
          : "Страницы";
    }

    $$("[data-summary-type]").forEach((node) => {
      node.textContent = data.type.label;
    });

    updateBrief(data);
    saveState();
    return data;
  }

  /* ---------- steps ---------- */

  function setStep(step) {
    const safe = Math.min(3, Math.max(1, step));
    state.step = safe;

    $$(".calc-step", root).forEach((panel) => {
      panel.classList.toggle("is-active", Number(panel.dataset.step) === safe);
    });

    $$(".calc-step-btn", root).forEach((button) => {
      const value = Number(button.dataset.step);
      button.classList.toggle("is-active", value === safe);
      button.classList.toggle("is-done", value < safe);
      button.setAttribute("aria-current", value === safe ? "step" : "false");
    });

    const back = $("#calc-back");
    if (back) back.style.visibility = safe === 1 ? "hidden" : "visible";

    const next = $("#calc-next");
    if (next) {
      next.innerHTML =
        safe < 3
          ? `Далее <span class="arr">→</span>`
          : `К брифу <span class="arr">↓</span>`;
    }

    if (safe === 3) {
      const name = $("#brief-name");
      if (name && !name.value) {
        // keep focus on the step, not the field
      }
    }

    saveState();
    updateSummary();
  }

  function onNext() {
    if (state.step < 3) {
      setStep(state.step + 1);
      return;
    }
    const panel = $(".calc-summary");
    if (panel) {
      panel.scrollIntoView({ behavior: "smooth", block: "center" });
      const name = $("#brief-name");
      if (name) setTimeout(() => name.focus({ preventScroll: true }), 450);
    }
  }

  /* ---------- brief ---------- */

  function buildBrief(data) {
    const lines = [];
    const name = state.name.trim();
    lines.push(name ? `Привет! Меня зовут ${name}.` : "Привет!");
    lines.push("Хочу обсудить проект — вот что выбрал в калькуляторе:");
    lines.push("");
    lines.push(`• Формат: ${data.type.label}`);
    lines.push(`• Тематика: ${data.nicheLabel}`);
    lines.push(`• Дизайн: ${data.design.label}`);
    lines.push(`• Объём: ${data.volume.label} ${unitForType(data.type)}`);
    lines.push(
      `• Дополнительно: ${
        data.features.length
          ? data.features
              .map((f) => (f.price ? f.label : `${f.label} (бесплатно)`))
              .join(", ")
          : "пока без дополнений"
      }`
    );
    lines.push(
      `• Срок: ${data.urgency.id === "urgent" ? "срочно" : "обычный"} (~${data.days} ${pluralDays(
        data.days
      )})`
    );
    lines.push(`• Ориентир по смете: ${formatPrice(data.total)}`);
    if (state.comment.trim()) {
      lines.push("");
      lines.push(`Комментарий: ${state.comment.trim()}`);
    }
    lines.push("");
    lines.push("Посмотрел портфолио — хочу обсудить детали.");
    return lines.join("\n");
  }

  function updateBrief(data) {
    const dataLocal = data || calculate();
    const brief = buildBrief(dataLocal);
    const tgLink = $("#tg-send");
    if (tgLink) {
      tgLink.href = `${
        (window.XXZRAUS && window.XXZRAUS.telegramUrl) ||
        "https://t.me/getmoneyfuckfame0"
      }?text=${encodeURIComponent(brief)}`;
      tgLink.dataset.brief = brief;
    }
    const copyButton = $("#copy-brief");
    if (copyButton) copyButton.dataset.copy = brief;
    const downloadButton = $("#download-brief");
    if (downloadButton) downloadButton.dataset.brief = brief;
    const orderLink = $("#order-site");
    if (orderLink) {
      const name = state.name.trim() ? `&name=${encodeURIComponent(state.name.trim())}` : "";
      orderLink.href = `order.html?brief=${encodeURIComponent(brief)}${name}`;
    }
  }

  function sendToTelegram(event) {
    const data = calculate();
    const brief = buildBrief(data);
    copyText(brief).then(() => {
      toast("Бриф скопирован. Вставьте его в чат, если Telegram не подставил текст.");
    });
    // Let the link open the chat; copying is insurance for clients
    // where the ?text= parameter is ignored.
    if (event) {
      // no preventDefault: the anchor opens t.me in a new tab
    }
  }

  function downloadBrief() {
    const data = calculate();
    const brief = buildBrief(data);
    const blob = new Blob([brief], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "xxzraus-brief.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast("Бриф скачан в .txt");
  }

  /* ---------- events ---------- */

  root.addEventListener("click", (event) => {
    const groupButton = event.target.closest("[data-group]");
    if (groupButton) {
      const group = groupButton.dataset.group;
      if (group in state) {
        state[group] = groupButton.dataset.value;
        if (group === "type") {
          volumeChoices();
        }
        syncSelected();
        if (group === "niche") {
          syncCustomNiche(groupButton.dataset.value === "other");
        }
        updateSummary();
      }
    }

    const stepButton = event.target.closest("[data-step-target]");
    if (stepButton) {
      setStep(Number(stepButton.dataset.stepTarget));
    }
  });

  root.addEventListener("change", (event) => {
    const input = event.target.closest("[data-feature]");
    if (!input) return;
    const id = input.dataset.feature;
    if (input.checked) {
      if (!state.features.includes(id)) state.features.push(id);
    } else {
      state.features = state.features.filter((item) => item !== id);
    }
    updateSummary();
  });

  root.addEventListener("input", (event) => {
    if (event.target.id === "brief-name") {
      state.name = event.target.value;
      updateBrief(calculate());
      saveState();
    }
    if (event.target.id === "brief-comment") {
      state.comment = event.target.value;
      updateBrief(calculate());
      saveState();
    }
    if (event.target.id === "custom-niche") {
      state.customNiche = event.target.value;
      updateSummary();
    }
  });

  const back = $("#calc-back");
  if (back) back.addEventListener("click", () => setStep(state.step - 1));

  const next = $("#calc-next");
  if (next) next.addEventListener("click", onNext);

  const reset = $("#calc-reset");
  if (reset) {
    reset.addEventListener("click", () => {
      state = { ...defaults, features: [] };
      $$("[data-feature]", root).forEach((input) => {
        input.checked = false;
      });
      const name = $("#brief-name");
      const comment = $("#brief-comment");
      const customNiche = $("#custom-niche");
      if (name) name.value = "";
      if (comment) comment.value = "";
      if (customNiche) customNiche.value = "";
      renderAll();
      setStep(1);
      updateSummary();
      toast("Расчёт сброшен");
    });
  }

  const tgSend = $("#tg-send");
  if (tgSend) tgSend.addEventListener("click", sendToTelegram);

  const download = $("#download-brief");
  if (download) download.addEventListener("click", downloadBrief);

  const copy = $("#copy-brief");
  if (copy) {
    copy.addEventListener("click", async () => {
      const ok = await copyText(buildBrief(calculate()));
      toast(ok ? "Бриф скопирован" : "Не получилось скопировать бриф");
    });
  }

  /* ---------- init ---------- */

  function renderAll() {
    typeChoices();
    nicheChips();
    designChoices();
    volumeChoices();
    featureChoices();
    urgencyChoices();
    syncSelected();

    const name = $("#brief-name");
    const comment = $("#brief-comment");
    if (name) name.value = state.name || "";
    if (comment) comment.value = state.comment || "";
    const customNiche = $("#custom-niche");
    if (customNiche) customNiche.value = state.customNiche || "";
    syncCustomNiche();
  }

  function init() {
    const paramType = new URLSearchParams(location.search).get("type");
    if (paramType && CALC.types.some((type) => type.id === paramType)) {
      state.type = paramType;
      state.step = 1;
    }

    if (!CALC.types.some((type) => type.id === state.type)) state.type = defaults.type;
    if (!CALC.niches.some((niche) => niche.id === state.niche)) state.niche = defaults.niche;
    if (!CALC.designs.some((design) => design.id === state.design)) state.design = defaults.design;
    if (!CALC.volumes.some((volume) => volume.id === state.volume)) state.volume = defaults.volume;
    if (!CALC.urgency.some((urgency) => urgency.id === state.urgency)) state.urgency = defaults.urgency;
    state.features = state.features.filter((id) =>
      CALC.features.some((feature) => feature.id === id)
    );
    state.customNiche = String(state.customNiche || "");

    renderAll();
    setStep(state.step || 1);
    updateSummary();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
