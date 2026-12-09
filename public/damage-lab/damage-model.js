(() => {
  "use strict";

  const types = ["physical", "fire", "cold", "lightning", "chaos"];
  const elements = ["fire", "cold", "lightning"];
  const names = {physical:"Физический", fire:"Огонь", cold:"Холод", lightning:"Молния", chaos:"Хаос", all:"Весь урон", elemental:"Стихийный"};
  const amounts = (make) => Object.fromEntries(types.map((type) => [type, make(type)]));
  const scopeTypes = (scope) => scope === "all" ? types : scope === "elemental" ? elements : [scope];
  const range = (min = 0, max = 0) => [Math.min(min, max), Math.max(min, max)];
  const scaled = (values, factor) => values.map((value) => value * factor);

  function add(target, values, factor = 1) {
    target[0] += values[0] * factor;
    target[1] += values[1] * factor;
    return target;
  }

  function applyTransfers(input, rules) {
    const conversion = amounts(() => []);
    const extra = amounts(() => []);
    for (const rule of rules) {
      for (const from of scopeTypes(rule.from)) {
        if (rule.kind === "conversion") {
          if (from !== rule.to) conversion[from].push(rule);
        } else {
          extra[from].push(rule);
        }
      }
    }

    const output = amounts(() => range());
    const capped = [];
    for (const type of types) {
      const converted = conversion[type].reduce((sum, rule) => sum + rule.value, 0);
      if (converted > 100 && input[type][1] > 0) capped.push(type);
      const divisor = Math.max(100, converted);
      add(output[type], input[type], (divisor - converted) / divisor);
      for (const rule of conversion[type]) add(output[rule.to], input[type], rule.value / divisor);
      for (const rule of extra[type]) add(output[rule.to], input[type], rule.value / 100);
    }
    return {output, capped};
  }

  function compute(state) {
    const initial = amounts((type) => {
      const [baseMin, baseMax, flatMin, flatMax] = state.damage[type];
      return add(scaled(range(baseMin, baseMax), state.baseEffect / 100), range(flatMin, flatMax), state.flatEffect / 100);
    });
    const skill = applyTransfers(initial, state.transfers.filter(({stage}) => stage === "skill"));
    const gear = applyTransfers(skill.output, state.transfers.filter(({stage}) => stage === "other"));
    const multipliers = amounts((type) => {
      let inc = 0;
      const more = [];
      for (const modifier of state.scales) {
        if (!scopeTypes(modifier.scope).includes(type)) continue;
        const decimal = modifier.value / 100;
        switch (modifier.kind) {
          case "increased": inc += decimal; break;
          case "reduced": inc -= decimal; break;
          case "more": more.push(1 + decimal); break;
          case "less": more.push(1 - decimal); break;
        }
      }
      return {inc: Math.max(0, 1 + inc), more};
    });
    const final = amounts((type) => {
      const {inc, more} = multipliers[type];
      return scaled(gear.output[type], more.reduce((factor, next) => factor * next, inc));
    });
    return {initial, skill:skill.output, converted:gear.output, final, multipliers,
      capped:[...new Set([...skill.capped, ...gear.capped])],
      total:Object.values(final).reduce((sum, value) => add(sum, value), range())};
  }

  const fresh = () => ({damage:amounts(() => [0,0,0,0]), baseEffect:100, flatEffect:100, transfers:[], scales:[]});
  const transfer = (kind, from = "physical", to = "fire", value = 0, stage = "other") => ({kind, from, to, value, stage});
  const scale = (kind, scope = "all", value = 0) => ({kind, scope, value});

  function preset(name) {
    const state = fresh();
    if (name === "extra") {
      state.damage.physical = [100,100,0,0];
      state.transfers.push(transfer("extra", "physical", "fire", 30));
      state.scales.push(scale("increased", "physical", 100), scale("increased", "fire", 50));
    } else if (name === "conversion") {
      state.damage.physical = [100,100,0,0];
      state.transfers.push(transfer("conversion", "physical", "cold", 80, "skill"),
        transfer("extra", "physical", "fire", 30));
    } else if (name === "infusion") {
      state.damage.fire = [100,100,0,0];
      state.scales.push(scale("increased", "all", 100), scale("more", "all", 0));
    } else {
      state.damage.physical = [100,100,0,0];
    }
    return state;
  }

  globalThis.DamageLab = Object.freeze({types, names, compute, preset, transfer, scale});
})();
