(() => {
  "use strict";

  const {types, names, compute, preset, transfer, scale} = globalThis.DamageLab;
  const $ = (id) => document.getElementById(id);
  const number = new Intl.NumberFormat("ru-RU", {maximumFractionDigits:2});
  const signed = new Intl.NumberFormat("ru-RU", {maximumFractionDigits:1, signDisplay:"exceptZero"});
  const formatRange = ([min, max]) => number.format(min) === number.format(max)
    ? number.format(min) : number.format(min) + "–" + number.format(max);
  const scaleNames = {increased:"Increased", reduced:"Reduced", more:"More", less:"Less"};
  const groupTypes = ["all", "elemental", ...types];
  const options = (keys, labels) => keys.map((value) => [value, labels[value]]);
  const scopes = options(groupTypes, names);
  let state;
  let activeType;
  let activePreset;
  let pinned;
  let rendered;

  function node(tag, className = "", content = "") {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content) element.textContent = content;
    return element;
  }

  function button(label, action, className = "") {
    const element = node("button", className, label);
    element.type = "button";
    element.addEventListener("click", action);
    return element;
  }

  function selectField(label, entries, value, change) {
    const labelElement = node("label", "dl-field");
    const select = node("select");
    for (const [key, title] of entries) {
      const option = node("option", "", title);
      option.value = key;
      select.append(option);
    }
    select.value = value;
    select.addEventListener("change", () => {change(select.value); renderResults();});
    labelElement.append(node("span", "", label), select);
    return labelElement;
  }

  function slider(label, value, change, {max = 500, limit = 1000000, unit = "", step = 1} = {}) {
    const group = node("div", "dl-slider");
    const heading = node("span", "dl-slider-title", label);
    const range = node("input");
    const entry = node("input");
    const control = node("div", "dl-slider-controls");
    const sliderMax = (amount) => Math.min(limit, Math.max(max, Math.ceil(amount / max) * max));
    range.type = "range";
    range.min = "0";
    range.max = String(sliderMax(value));
    range.step = String(step);
    range.value = String(value);
    range.setAttribute("aria-label", label);
    entry.type = "number";
    entry.min = "0";
    entry.max = String(limit);
    entry.step = "any";
    entry.value = String(value);
    entry.setAttribute("aria-label", label + " · точное значение" + (unit ? " (" + unit + ")" : ""));
    let current = value;
    const commit = (next) => {
      current = next;
      change(next);
      renderResults();
    };
    range.addEventListener("input", () => {
      entry.value = range.value;
      commit(Number(range.value));
    });
    entry.addEventListener("input", () => {
      if (!Number.isFinite(entry.valueAsNumber)) return;
      const next = Math.min(limit, Math.max(0, entry.valueAsNumber));
      range.max = String(Math.max(Number(range.max), sliderMax(next)));
      range.value = String(next);
      commit(next);
    });
    entry.addEventListener("change", () => { entry.value = String(current); });
    const exact = node("div", "dl-exact");
    exact.append(entry);
    if (unit) exact.append(node("span", "", unit));
    control.append(range, exact);
    group.append(heading, control);
    return group;
  }

  function renderBase() {
    const tabs = $("type-tabs");
    tabs.replaceChildren(...types.map((type) => {
      const item = button(names[type], () => {
        activeType = type;
        renderBase();
        tabs.querySelector('[aria-pressed="true"]').focus();
      });
      item.dataset.damage = type;
      item.setAttribute("aria-pressed", String(type === activeType));
      return item;
    }));
    const amounts = state.damage[activeType];
    const makeRange = (title, offset) => {
      const section = node("div", "dl-base-range");
      const grid = node("div", "dl-control-grid");
      grid.append(...["мин.", "макс."].map((part, index) => {
        const i = index + offset;
        return slider(title + " · " + part, amounts[i], (value) => { amounts[i] = value; }, {step:0.1});
      }));
      section.append(node("h3", "", title), grid);
      return section;
    };
    $("base-controls").replaceChildren(makeRange("Базовый урон", 0), makeRange("Добавленный урон", 2));
  }

  function renderRules() {
    const row = (title, list, index) => {
      const item = node("div", "dl-rule");
      const head = node("div", "dl-rule-head");
      const remove = button("×", () => {
        const section = item.closest("section");
        list.splice(index, 1);
        renderRules();
        renderResults();
        if (section) section.querySelector("[data-add]").focus();
      }, "dl-remove");
      remove.setAttribute("aria-label", "Убрать " + title + " " + (index + 1));
      head.append(node("b", "", title), remove);
      item.append(head);
      return item;
    };

    const transfers = state.transfers.map((rule, index) => {
      const title = rule.kind === "extra" ? "Extra · урон в виде дополнительного" : "Конверсия";
      const item = row(title, state.transfers, index);
      const fields = node("div", "dl-rule-fields");
      fields.append(
        selectField("Из", scopes, rule.from, (value) => {rule.from = value;}),
        selectField("В", options(types, names), rule.to, (value) => {rule.to = value;}),
        selectField("Источник", [["skill","Само умение"],["other","Прочие источники"]], rule.stage, (value) => {rule.stage = value;})
      );
      const value = slider(title + " №" + (index + 1), rule.value, (next) => {rule.value = next;},
        rule.kind === "conversion" ? {max:100, limit:100, step:0.1, unit:"%"} : {max:100, step:0.1, unit:"%"});
      value.querySelector(".dl-slider-title").textContent = "Доля исходного урона";
      item.append(fields, value);
      return item;
    });
    $("transfers").replaceChildren(...(transfers.length ? transfers : [node("p", "muted dl-empty", "Нет конверсии и Extra.")]));
    const scales = state.scales.map((rule, index) => {
      const item = row(scaleNames[rule.kind], state.scales, index);
      const fields = node("div", "dl-scale-fields");
      const limited = rule.kind === "less";
      fields.append(
        selectField("Применяется к", scopes, rule.scope, (value) => {rule.scope = value;}),
        slider(scaleNames[rule.kind] + " №" + (index + 1), rule.value, (next) => {rule.value = next;},
          {max:limited ? 100 : 500, limit: limited ? 100 : 1000000, step:0.1, unit:"%"})
      );
      item.append(fields);
      return item;
    });
    $("scales").replaceChildren(...(scales.length ? scales : [node("p", "muted dl-empty", "Нет множителей.")]));
  }

  function damageLine(type, value) {
    const line = node("div", "dl-value");
    line.dataset.damage = type;
    line.append(node("span", "", names[type]), node("b", "", formatRange(value)));
    return line;
  }

  function renderComparison() {
    const target = $("comparison");
    const display = (label, values) => label + ": " + formatRange(values);
    const relative = (before, after) => {
      if (!before[0] || !before[1]) return "";
      const pairs = before.map((value, i) => signed.format(100 * (after[i] / value - 1)) + "%");
      return " (" + (pairs[0] === pairs[1] ? pairs[0] : pairs.join(" / ")) + ")";
    };
    const lines = [];
    if (activePreset === "infusion") {
      const before = compute({...state, scales:[...state.scales, scale("increased", "all", 100)]}).total;
      const after = compute({...state, scales:[...state.scales, scale("more", "all", 100)]}).total;
      lines.push(node("span", "", display("Насыщение · было (+100% increased)", before)),
        node("span", "dl-after", display("Стало (100% more)", after) + relative(before, after)),
        node("small", "muted", "Одна и та же база. Сравнивается только бонус насыщения огнём."));
    }
    if (pinned) {
      lines.push(node("span", "", display("Зафиксировано", pinned)),
        node("span", "dl-after", display("Сейчас", rendered.total) + relative(pinned, rendered.total)));
    } else if (!lines.length) {
      lines.push(node("span", "", "Зафиксируй результат, чтобы сравнить с новой раскладкой."));
    }
    target.replaceChildren(...lines);
    $("unpin").hidden = !pinned;
    $("pin").textContent = pinned ? "Обновить точку сравнения" : "Зафиксировать для сравнения";
  }

  function renderResults() {
    rendered = compute(state);
    const values = types.filter((type) => rendered.final[type][1] > 0);
    $("total").textContent = formatRange(rendered.total);
    $("mobile-value").textContent = formatRange(rendered.total);
    $("totals").replaceChildren(...(values.length ? values.map((type) => damageLine(type, rendered.final[type]))
      : [node("p", "muted", "Попадание не наносит урон.")]));
    const average = ([min, max]) => (min + max) / 2;
    const totalAverage = average(rendered.total);
    $("breakdown").replaceChildren(...values.map((type) => {
      const part = node("span");
      part.dataset.damage = type;
      part.style.flex = String(average(rendered.final[type]) / totalAverage);
      return part;
    }));
    const steps = [
      ["База с добавленным уроном", rendered.initial], ["После правил умения", rendered.skill],
      ["После остальных правил", rendered.converted], ["Множители и итог", rendered.final],
    ];
    const wasOpen = Array.from($("steps").children, (child) => child.open);
    $("steps").replaceChildren(...steps.map(([title, amounts], index) => {
      const section = node("details", "dl-step");
      section.open = wasOpen[index] ?? false;
      const total = types.reduce(([min,max], type) => [min+amounts[type][0],max+amounts[type][1]], [0,0]);
      const summary = node("summary");
      summary.append(node("span", "", title), node("b", "", formatRange(total)));
      section.append(summary);
      const nonzero = types.filter((type) => amounts[type][1] > 0 || (index === 3 && rendered.converted[type][1] > 0));
      for (const type of nonzero) {
        const line = damageLine(type, amounts[type]);
        section.append(line);
        if (index === 3) {
          const {inc, more} = rendered.multipliers[type];
          const terms = [formatRange(rendered.converted[type]), number.format(inc) + " (inc/red)", ...more.map((factor) => number.format(factor))];
          section.append(node("small", "muted dl-formula", terms.join(" × ")));
        }
      }
      if (!nonzero.length) section.append(node("p", "muted", "Нет урона."));
      return section;
    }));
    const warnings = $("warnings");
    warnings.hidden = !rendered.capped.length;
    warnings.textContent = rendered.capped.length ? "Конверсия свыше 100% делится пропорционально: " + rendered.capped.map((type) => names[type]).join(", ") + "." : "";
    renderComparison();
  }

  function applyPreset(name) {
    activePreset = name;
    state = preset(name);
    activeType = name === "infusion" ? "fire" : "physical";
    pinned = null;
    for (const item of document.querySelectorAll("[data-preset]")) {
      item.setAttribute("aria-pressed", String(item.dataset.preset === name));
    }
    $("coefficients").replaceChildren(
      slider("Коэффициент базового урона", state.baseEffect, (value) => {state.baseEffect = value;}, {step:0.1, unit:"%"}),
      slider("Эффективность добавленного урона", state.flatEffect, (value) => {state.flatEffect = value;}, {step:0.1, unit:"%"})
    );
    renderBase();
    renderRules();
    renderResults();
  }

  for (const item of document.querySelectorAll("[data-preset]")) {
    item.addEventListener("click", () => applyPreset(item.dataset.preset));
  }
  for (const item of document.querySelectorAll("[data-add]")) {
    item.addEventListener("click", () => {
      const kind = item.dataset.add;
      const isTransfer = kind === "conversion" || kind === "extra";
      if (isTransfer) {
        const destination = activeType === "fire" ? "cold" : "fire";
        state.transfers.push(transfer(kind, activeType, destination));
      } else {
        state.scales.push(scale(kind));
      }
      renderRules();
      renderResults();
      const last = $(isTransfer ? "transfers" : "scales").lastElementChild;
      last.querySelector("input[type=range]").focus();
    });
  }
  $("pin").addEventListener("click", () => {
    pinned = [...rendered.total];
    renderComparison();
  });
  $("unpin").addEventListener("click", () => {
    pinned = null;
    renderComparison();
    $("pin").focus();
  });
  $("reset").addEventListener("click", () => applyPreset("base"));
  if (location.protocol !== "file:") $("patch-link").href = "../";
  applyPreset("extra");
})();
