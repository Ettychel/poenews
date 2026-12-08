const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const fixed = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const interval = (oldValue, newValue, suffix = "") =>
  [oldValue, newValue].map((value) => number.format(value) + suffix).join(" → ");
const scalar = (value, suffix = "") => number.format(value) + suffix;

const mechanics = {
  bleed({ hit, seconds }) {
    const oldRate = hit * .15;
    const newRate = hit * .30;
    const totals = [oldRate * Math.min(seconds, 5), newRate * Math.min(seconds, 8)];
    return {
      rate: interval(oldRate, newRate),
      total: interval(...totals),
      chart: totals,
      chartMax: newRate * 8,
      explain: seconds >= 8 ? "Оба эффекта закончились."
        : seconds >= 5 ? "Кровотечение 0.5.5 уже закончилось, в 1.0 оно продолжается до 8-й секунды."
        : "Оба эффекта ещё наносят урон. Старый заканчивается на 5 с, новый на 8 с.",
    };
  },
  ward({ defence }) {
    const ward = defence * .30;
    const limits = [Math.min(ward, 32000), Math.min(ward, 5000)];
    return {
      absorbed: interval(...limits),
      chart: limits,
      explain: limits[1] >= 5000
        ? "Новый барьер уже на потолке: дальнейший рост брони и уклонения его не увеличит."
        : `До нового потолка ещё ${scalar(Math.ceil(5000 / .30 - defence))} брони и уклонения.`,
    };
  },
  derange({ intelligence, mana }) {
    const oldMultiplier = 1 + .08 * Math.floor(intelligence / 100);
    return {
      multiplier: "×" + fixed.format(oldMultiplier) + " → ×" + fixed.format(1.30),
      cost: interval(intelligence, mana),
    };
  },
  blood({ life, blood, hit }) {
    const cap = life / 2;
    const reserve = Math.min(blood, cap);
    const spent = Math.min(reserve, hit);
    const capped = reserve < blood
      ? `${scalar(blood - reserve)} крови не поместилось.`
      : "Вся кровь помещается.";
    return {
      cap: scalar(cap),
      reserve: scalar(reserve),
      total: `${scalar(hit)} + ${scalar(spent)} = ${scalar(hit + spent)}`,
      explain: `${capped} Удар списал ${scalar(spent)} крови, осталось ${scalar(reserve - spent)}.`,
    };
  },
  freeze({ rarity, spent }) {
    const count = { normal: 1, magic: 1, rare: 2, unique: 3 }[rarity];
    const left = Math.max(0, count - spent);
    return { limit: count, remaining: left, left: scalar(left), effect: left > 0 ? "Ещё действует" : "Снята" };
  },
  weakness({ stacks, increase }) {
    const addedBefore = Math.min(stacks, 20) * (1 + increase / 100);
    return { added: interval(addedBefore, Math.min(stacks, 10), " п. п.") };
  },
  nightguard({ level, hit }) {
    const cap = 100 + 10 * level;
    return { cap: scalar(cap), reserved: scalar(Math.min(cap, hit)), overflow: scalar(Math.max(0, hit - cap)) };
  },
  energy({ threshold, power }) {
    return {
      base: scalar(Math.min(threshold, 100) / 100 * power),
      ceiling: scalar(power),
      explain: threshold > 100
        ? "Учитываются только первые 100% порога. Всё сверх не даёт базовой энергии."
        : "До 100% порога базовая энергия растёт вместе с этим процентом.",
    };
  },
  charges({ charges }) {
    return { damage: [1 + .1 * charges, 1 + .2 * charges].map((value) => "×" + number.format(value)).join(" → ") };
  },
};

function readInput(control) {
  if (control.type !== "number" && control.type !== "range") {
    return control.value;
  }

  if (!Number.isFinite(control.valueAsNumber)) {
    return null;
  }

  const min = control.min === "" ? -Infinity : Number(control.min);
  const max = control.max === "" ? Infinity : Number(control.max);

  return Math.min(max, Math.max(min, control.valueAsNumber));
}

function bindModel(form) {
  const evaluate = mechanics[form.dataset.model];
  if (!evaluate) {
    return;
  }

  const fields = [...form.querySelectorAll("[data-field]")];
  const byName = new Map(fields.map((control) => [control.name, control]));
  const outputs = [...form.querySelectorAll("[data-result]")];
  const ranges = [...form.querySelectorAll("[data-range-value]")];
  const pips = [...form.querySelectorAll(".freeze-pips span")];
  const step = form.querySelector("[data-step]");
  let limit = 0;
  const bars = [...form.querySelectorAll(".model-bars meter")];
  const render = () => {
    const values = fields.map((control) => [control.name, readInput(control)]);
    const result = values.some(([, value]) => value === null) ? null : evaluate(Object.fromEntries(values));

    for (const output of ranges) {
      const field = byName.get(output.dataset.rangeValue);
      output.value = scalar(field.valueAsNumber, field.dataset.unit);
    }

    if (step) {
      limit = result?.limit ?? 0;
      step.disabled = !result?.remaining;
      pips.forEach((pip, index) => {
        pip.hidden = index >= limit;
        pip.classList.toggle("used", index >= (result?.remaining ?? 0));
      });
    }

    for (const output of outputs) {
      output.value = result?.[output.dataset.result] ?? "—";
    }

    if (bars.length) {
      const chart = result?.chart ?? [];
      const max = Math.max(1, result?.chartMax ?? 0, ...chart);
      bars.forEach((meter, index) => {
        meter.max = max;
        meter.value = chart[index] ?? 0;
      });
    }
  };

  form.addEventListener("input", render);
  form.addEventListener("change", (event) => {
    const reset = byName.get(event.target.dataset.reset);
    if (reset) {
      reset.value = "0";
    }
    render();
  });
  form.addEventListener("click", (event) => {
    const preset = event.target.closest("button[data-set]");
    const set = preset && byName.get(preset.dataset.set);
    if (set) {
      set.value = preset.dataset.value;
      render();
    }

    if (step && event.target.closest("button") === step) {
      const field = byName.get(step.dataset.step);
      field.value = Math.min(limit, Number(field.value) + 1);
      render();
    }
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  render();
}

async function bindSummaryLinks() {
  const script = document.getElementById("summary-links");
  const resource = script
    ? JSON.parse(script.textContent)
    : await fetch(new URL("./patch-notes-editorial.json", import.meta.url)).then(response => response.ok ? response.json() : null).catch(() => null);
  const links = resource?.summaryLinks;
  if (!links) return;
  const atlas = document.body.dataset.patchReader || new URL("./", import.meta.url).href;
  const formatter = new Intl.NumberFormat("ru-RU");
  for (const [id, { points }] of Object.entries(links)) {
    const article = document.getElementById(id);
    if (!article || !points.length) continue;
    const nav = document.createElement("nav");
    nav.className = "brief-patch-links";
    nav.setAttribute("aria-label", "Точные пункты патчноута");
    const leading = document.createElement("span");
    leading.textContent = "В патчноуте";
    nav.append(leading);
    for (const [index, point] of points.entries()) {
      const [scope, ordinal] = point.split(":");
      const section = resource.sectionTitles?.[scope] ?? scope.replaceAll("-", " ");
      const link = document.createElement("a");
      link.href = atlas + "#change-" + point;
      link.textContent = points.length === 1 ? "К точной правке ↓" : formatter.format(index + 1);
      link.title = section + " · " + ordinal;
      link.setAttribute("aria-label", section + ", пункт " + Number(ordinal));
      nav.append(link);
    }
    const meta = Array.from(article.querySelectorAll(".brief-meta")).at(-1);
    if (meta) meta.before(nav);
    else article.append(nav);
  }
}

if (typeof document !== "undefined") {
  void bindSummaryLinks();
  for (const form of document.querySelectorAll("form[data-model]")) {
    bindModel(form);
  }
  const reveal = () => {
    const section = document.getElementById(location.hash.slice(1));
    const group = section?.closest(".mechanic-group");
    if (group && !group.open) {
      group.open = true;
      requestAnimationFrame(() => section.scrollIntoView());
    }
  };

  window.addEventListener("hashchange", reveal);
  reveal();
}

export { mechanics };
