const numberFormat = new Intl.NumberFormat("ru-RU");
const durationFormat = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const models = {
  cooldown(form, read) {
    const recovery = read("recovery");
    form.elements.recoveryLabel.textContent = numberFormat.format(recovery);
    return durationFormat.format(read("seconds") / (1 + recovery / 100)) + " с";
  },
  ward(form, read) {
    const { armourStep, shieldStep, shieldGrant } = form.dataset;
    const armourAndEvasion = Math.floor((read("armour") + read("evasion")) / Number(armourStep));
    const shield = Math.floor(read("shield") / Number(shieldStep)) * Number(shieldGrant);
    return numberFormat.format(armourAndEvasion + shield);
  },
  poison(form, read) {
    const stacks = read("poisons");
    form.elements.poisonLabel.textContent = numberFormat.format(stacks);
    return "+" + numberFormat.format(stacks * Number(form.dataset.perStack)) + "%";
  },
};

for (const form of document.querySelectorAll("form[data-model]")) {
  const calculate = models[form.dataset.model];
  const read = (name) => {
    const value = form.elements.namedItem(name).valueAsNumber;
    return Number.isFinite(value) ? Math.max(0, value) : 0;
  };
  const update = () => {
    form.elements.result.textContent = calculate(form, read);
  };
  form.addEventListener("input", update);
  form.addEventListener("submit", (event) => event.preventDefault());
  update();
}
