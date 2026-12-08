import { renderChrome, h } from "./layout.js";
import { connect } from "./db.js";
import { watchAll } from "./live-state.js";
import { inr } from "./format.js";
import { CATEGORIES } from "./constants.js";

renderChrome("results.html");
const STATUS = { available: "Waiting", sold: "Sold", unsold: "Unsold" };
const $ = (id) => document.getElementById(id);
const { store } = await connect();
let state = null;

watchAll(store, { onState: (s) => { state = s; render(); } });

function playerRow(p, showPrice) {
  const t = h("div", { class: "thumb" });
  t.style.backgroundImage = `url(${p.photo})`;
  return h("li", {}, t,
    h("span", {}, p.name, h("span", { class: "sub", text: `${p.role}, ${CATEGORIES[p.category] ? CATEGORIES[p.category].label : ""}` })),
    h("span", { class: "price", text: showPrice ? inr(p.soldPrice) : "" }));
}

function render() {
  if (!state || !state.loaded.players) return;
  const { cfg, players } = state;
  const sold = players.filter((p) => p.status === "sold");
  const unsold = players.filter((p) => p.status === "unsold");
  $("progress").textContent = `${sold.length} sold, ${unsold.length} unsold, ${players.length - sold.length - unsold.length} still to come.`;

  const grid = $("teams");
  grid.textContent = "";
  for (const k of ["team1", "team2"]) {
    const t = state.teams[k];
    const squad = sold.filter((p) => p.team === k).sort((a, b) => b.soldPrice - a.soldPrice);
    const spent = squad.reduce((n, p) => n + p.soldPrice, 0);
    const list = h("ul", { class: "squad" }, squad.length ? squad.map((p) => playerRow(p, true)) : h("li", { class: "empty", text: "No players yet." }));
    grid.append(h("section", {},
      h("div", { class: "result-head", dataset: { team: k } },
        h("h2", { text: cfg.teamNames[k] }),
        h("dl", { class: "result-stats" },
          h("div", {}, h("dt", { text: "Players" }), h("dd", { text: String(squad.length) })),
          h("div", {}, h("dt", { text: "Spent" }), h("dd", { text: inr(spent) })),
          h("div", {}, h("dt", { text: "Purse left" }), h("dd", { text: t ? inr(t.purseLeft) : "" })),
        )),
      h("div", { class: "result-body" }, list)));
  }

  renderPool(players);

  const ul = $("unsold");
  ul.textContent = "";
  if (!unsold.length) ul.append(h("li", { class: "empty", text: "Nobody is unsold." }));
  unsold.forEach((p) => ul.append(playerRow(p, false)));
}


/* Every approved player with their skills, sold or not. */
function renderPool(players) {
  const body = $("pool");
  if (!body) return;
  body.textContent = "";
  $("pool-count").textContent = `(${players.length})`;
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name));
  if (!sorted.length) { body.append(h("tr", {}, h("td", { colspan: "7", class: "empty", text: "No approved players yet." }))); return; }
  for (const p of sorted) {
    const team = p.team && state.cfg.teamNames[p.team] ? state.cfg.teamNames[p.team] : "";
    body.append(h("tr", {},
      h("td", { text: p.name }),
      h("td", { text: p.role || "" }),
      h("td", { text: p.batting || "" }),
      h("td", { text: p.bowling || "" }),
      h("td", { text: p.skill ? `${p.skill}/5` : "" }),
      h("td", { text: p.bio || "" }),
      h("td", { text: team ? `${STATUS[p.status] || p.status}, ${team}` : (STATUS[p.status] || p.status || "") })));
  }
}

/* CSV with public fields only: no emails or phone numbers. */
$("csv").addEventListener("click", () => {
  if (!state) return;
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["Team", "Employee ID", "Name", "Role", "Batting", "Bowling", "Skill (1-5)", "Bio", "Category", "Base price", "Sold for", "Status"]];
  for (const p of state.players) {
    rows.push([p.team ? state.cfg.teamNames[p.team] : "", p.id, p.name, p.role, p.batting, p.bowling, p.skill, p.bio, p.category, p.basePrice, p.soldPrice || "", p.status]);
  }
  const csv = rows.map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = h("a", { href: url, download: "relanto-auction-results.csv" });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});
import("./page-motion.js").then((m) => m.enhance({ lenis: true })).catch(() => {});
