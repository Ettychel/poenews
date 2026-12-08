const multiplierFormat = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const derangeModel = document.querySelector("#derange-model");

if (derangeModel) {
  const { oldBonusPerHundred, new: newBonus } = derangeModel.dataset;
  const { intelligence, intelligenceLabel, result } = derangeModel.elements;
  const formatBonus = (more) => "×" + multiplierFormat.format(1 + more / 100);
  const update = () => {
    const points = intelligence.valueAsNumber;
    intelligenceLabel.textContent = points.toString();
    result.textContent = [formatBonus((points / 100) * Number(oldBonusPerHundred)), formatBonus(Number(newBonus))].join(" → ");
  };

  derangeModel.addEventListener("input", update);
  derangeModel.addEventListener("submit", (event) => event.preventDefault());
  update();
}
