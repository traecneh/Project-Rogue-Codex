// Arakard, Discord #information, Dec 13–14, 2026. The direction of the hit matters.
function evaluateAntiZergMatchup(attackers, defenders) {
  const extra = Math.max(0, attackers - defenders);
  const ratio = 5 * extra / defenders;
  const size = 2.5 * extra;
  const reduction = Math.min(30, ratio + size);
  return { extra, ratio, size, reduction };
}

function initAntiZergCalculator(root = document) {
  const attack = root.querySelector("#anti-zerg-attackers");
  const defense = root.querySelector("#anti-zerg-defenders");
  if (!attack || !defense) return;

  const percent = (value) => `${Math.round(value * 100) / 100}%`;
  const players = (count) => `${count} player${count === 1 ? "" : "s"}`;
  const chart = root.querySelector(".anti-zerg-chart table");
  const header = chart.tHead.rows[0];
  const rows = chart.tBodies[0];
  for (let i = 1; i <= 10; i++) {
    const column = document.createElement("th");
    column.scope = "col";
    column.textContent = i;
    header.appendChild(column);

    const row = rows.insertRow();
    const label = document.createElement("th");
    label.scope = "row";
    label.textContent = i;
    row.appendChild(label);
    for (let j = 1; j <= 10; j++) {
      const cell = row.insertCell();
      const { reduction } = evaluateAntiZergMatchup(i, j);
      cell.textContent = percent(reduction);
      cell.dataset.band = Math.ceil(reduction / 5);
    }
  }

  function updateCalculator() {
    const a = attack.valueAsNumber;
    const d = defense.valueAsNumber;
    const { extra, ratio, size, reduction } = evaluateAntiZergMatchup(a, d);
    root.querySelector("[data-attackers-value]").textContent = players(a);
    root.querySelector("[data-defenders-value]").textContent = players(d);
    root.querySelector("[data-reduction-result]").textContent = percent(reduction);
    const healing = extra ? ` Defenders heal ${percent(reduction)} less.` : "";
    root.querySelector("[data-reduction-scenario]").textContent =
      `${a} vs ${d} · Attackers deal ${percent(100 - reduction)} damage.${healing}`;
    let note = "The attacking team has no numerical advantage.";
    if (extra) {
      note = `${percent(ratio)} from the ratio + ${percent(size)} from ${extra} extra attacker${extra === 1 ? "" : "s"}.`;
      if (reduction === 30) note += " The 30% cap applies.";
    }
    root.querySelector("[data-reduction-note]").textContent = note;
    chart.querySelector("[aria-current]")?.removeAttribute("aria-current");
    rows.rows[a - 1]?.cells[d]?.setAttribute("aria-current", "true");
  }

  attack.addEventListener("input", updateCalculator);
  defense.addEventListener("input", updateCalculator);
  updateCalculator();
}

document.addEventListener("DOMContentLoaded", () => initAntiZergCalculator());
