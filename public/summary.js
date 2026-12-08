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
      uptime: interval(Math.min(seconds, 5), Math.min(seconds, 8), " с"),
    };
  },
  ward({ defence }) {
    const ward = defence * .30;
    const limits = [Math.min(ward, 32000), Math.min(ward, 5000)];
    return {
      absorbed: interval(...limits),
      chart: limits,
      remaining: scalar(Math.max(0, Math.ceil(5000 / .30) - defence)),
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
    const reserve = Math.min(blood, life / 2);
    const spent = Math.min(reserve, hit);
    return { reserve: scalar(reserve), total: scalar(hit + spent), spent: scalar(spent), left: scalar(reserve - spent) };
  },
  opening({ rarity, life }) {
    const cutoff = { normal: 65, magic: 80, rare: 90, unique: 95 }[rarity];
    return { threshold: scalar(cutoff, "%"), eligible: life >= cutoff ? "Да" : "Нет" };
  },
  freeze({ rarity, spent }) {
    const count = { normal: 1, magic: 1, rare: 2, unique: 3 }[rarity];
    const left = Math.max(0, count - spent);
    return { charges: scalar(count), left: scalar(left), effect: left > 0 ? "Ещё действует" : "Снята" };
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
    return { base: scalar(Math.min(threshold, 100) / 100 * power), ceiling: scalar(power) };
  },
  fractures({ total, eligible }) {
    return {
      usable: total >= 4 ? "Да, по старому условию" : "Нет",
      revised: Math.min(total, eligible) >= 4 ? "Да, по новому условию" : "Нет",
    };
  },
  atlas({ points }) {
    return { left: scalar(Math.max(0, 75 - points)) };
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
  const outputs = [...form.querySelectorAll("[data-result]")];
  const bars = [...form.querySelectorAll(".model-bars meter")];
  const render = () => {
    const values = fields.map((control) => [control.name, readInput(control)]);
    const result = values.some(([, value]) => value === null) ? null : evaluate(Object.fromEntries(values));

    for (const output of outputs) {
      output.value = result?.[output.dataset.result] ?? "—";
    }

    if (bars.length) {
      const chart = result?.chart ?? [];
      const max = Math.max(1, ...chart);
      bars.forEach((meter, index) => {
        meter.max = max;
        meter.value = chart[index] ?? 0;
      });
    }
  };

  form.addEventListener("input", render);
  form.addEventListener("change", render);
  form.addEventListener("submit", (event) => event.preventDefault());
  render();
}

if (typeof document !== "undefined") {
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
