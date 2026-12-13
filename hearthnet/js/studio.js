// =========================================================
// Hearthnet 400 — fills the week grid from each row's data-on="from-to"
// =========================================================

document.querySelectorAll(".weeks__row[data-on]").forEach((row) => {
  const [from, to] = row.dataset.on.split("-").map(Number);
  for (let w = 1; w <= 10; w++) {
    const cell = document.createElement("span");
    cell.className = `bar${w >= from && w <= to ? " on" : ""}`;
    row.append(cell);
  }
});
