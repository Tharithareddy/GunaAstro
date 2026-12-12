(function () {
  "use strict";
  const G = window.GunaMilan;
  const form = document.getElementById("form");
  const errorBox = document.getElementById("error");
  const result = document.getElementById("result");

  // India first, then every zone the browser knows.
  const INDIA = "Asia/Kolkata";
  const zones = (Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone") : ["UTC"])
    .filter((z) => z !== INDIA && z !== "Asia/Calcutta");
  for (const name of ["groomZone", "brideZone"]) {
    form.elements[name].append(new Option("India (Asia/Kolkata)", INDIA),
      ...zones.map((z) => new Option(z.replace(/_/g, " "), z)));
  }
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  form.elements.groomDate.max = form.elements.brideDate.max = today;

  const num = (n) => String(n).replace(/\.5$/, "½").replace(/^0½/, "½");

  function wheel(groom, bride, total) {
    const C = 160, R1 = 152, R0 = 118;
    const pt = (r, a) => `${(C + r*Math.sin(a)).toFixed(2)} ${(C - r*Math.cos(a)).toFixed(2)}`;
    const step = 2*Math.PI/27;
    let out = "";
    for (let i = 0; i < 27; i++) {
      const isG = i === groom.nakshatraIndex, isB = i === bride.nakshatraIndex;
      const ring = (inner, outer, cls) => {
        const a = i*step, b = (i + 1)*step;
        return `<path class="seg ${cls}" d="M${pt(outer, a)} A${outer} ${outer} 0 0 1 ${pt(outer, b)} L${pt(inner, b)} A${inner} ${inner} 0 0 0 ${pt(inner, a)} Z"/>`;
      };
      // A shared nakshatra is split: groom on the outer half, bride on the inner half.
      if (isG && isB) out += ring(135, R1, "g") + ring(R0, 135, "b");
      else out += ring(R0, R1, isG ? "g" : isB ? "b" : "");
      const [x, y] = pt(135, (i + 0.5)*step).split(" ");
      out += `<text class="num ${isG || isB ? "on" : ""}" x="${x}" y="${y}">${i + 1}</text>`;
    }
    return `<svg class="wheel" viewBox="0 0 320 320" role="img" aria-label="${total} out of 36. Groom's Moon in ${groom.nakshatra}, bride's Moon in ${bride.nakshatra}.">
      ${out}<text class="score" x="160" y="152">${num(total)}</text><text class="of" x="160" y="190">out of 36</text></svg>`;
  }

  function moon(label, cls, segment, known) {
    const p = segment.profile;
    const pada = known ? `, pada ${p.pada}` : "";
    return `<div><dt class="${cls}">${label}</dt><dd>${p.nakshatra} nakshatra${pada}<br>
      <span class="muted">${p.rashi} (${p.rashiEnglish}) Moon sign</span></dd></div>`;
  }

  const formatters = new Map(); // creating a formatter is slow, so reuse them
  function format(ms, options) {
    const key = JSON.stringify(options);
    if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat("en-GB", options));
    return formatters.get(key).format(ms);
  }
  const clock = (ms, zone) => format(ms, { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  function when(segment, birth) {
    if (birth.time) return birth.time;
    if (segment.share === 1) return "Any time";
    const end = clock(segment.to, birth.timeZone);
    return `${clock(segment.from, birth.timeZone)} to ${end === "00:00" ? "24:00" : end}`;
  }

  function render(r, groom, bride) {
    const { best } = r;
    const uncertain = r.min !== r.max;
    const several = r.outcomes.length > 1;
    // Don't state a verdict as settled when another birth time would change it.
    const text = G.verdict(best.total);
    const settled = r.outcomes.every((o) => G.verdict(o.total) === text);
    const heading = settled ? text : `Most likely: ${text[0].toLowerCase()}${text.slice(1)}`;
    const notes = best.kootas.filter((k) => k.note);
    const missing = [!groom.time && "groom", !bride.time && "bride"].filter(Boolean).join(" and ");

    result.innerHTML = `
      <div class="summary">
        ${wheel(best.groom.profile, best.bride.profile, best.total)}
        <div>
          <h2>${heading}</h2>
          <dl class="moons">
            ${moon("Groom", "groom-ink", best.groom, groom.time)}
            ${moon("Bride", "bride-ink", best.bride, bride.time)}
          </dl>
          ${uncertain ? `<p class="notice">This is the most likely score (${Math.round(best.probability*100)}% of possible birth times).
            Without a birth time for the ${missing}, it could be anywhere from <strong>${num(r.min)} to ${num(r.max)}</strong>.</p>` : ""}
          ${!uncertain && missing ? `<p class="notice">No birth time was given for the ${missing}, but the score is the same at any time that day.</p>` : ""}
        </div>
      </div>
      <h2>Score by koota</h2>
      <div class="scroll"><table>
        <thead><tr><th scope="col">Koota</th><th scope="col">Groom</th><th scope="col">Bride</th><th scope="col">Points</th></tr></thead>
        <tbody>${best.kootas.map((k) => `<tr><th scope="row">${k.name}<small>${k.meaning}</small></th>
          <td>${k.groom}</td><td>${k.bride}</td><td>${num(k.points)} / ${k.max}</td></tr>`).join("")}</tbody>
        <tfoot><tr><th scope="row" colspan="3">Total</th><td>${num(best.total)} / 36</td></tr></tfoot>
      </table></div>
      ${notes.length ? `<h2>Doshas</h2><ul class="notes">${notes.map((k) => `<li>${k.note}</li>`).join("")}</ul>
        <p class="muted">Cancellations are shown for reference and do not change the score.</p>` : ""}
      ${several ? `<h2>Scores by birth time</h2>
        <div class="scroll"><table>
          <thead><tr><th scope="col">Groom born</th><th scope="col">Bride born</th><th scope="col">Score</th></tr></thead>
          <tbody>${r.outcomes.map((o) => `<tr>
            <td>${when(o.groom, groom)}<br><span class="muted">${o.groom.profile.nakshatra}, ${o.groom.profile.rashi}</span></td>
            <td>${when(o.bride, bride)}<br><span class="muted">${o.bride.profile.nakshatra}, ${o.bride.profile.rashi}</span></td>
            <td>${num(o.total)} / 36</td></tr>`).join("")}</tbody>
        </table></div>` : ""}`;
    result.hidden = false;
    result.scrollIntoView({ block: "start" });
  }

  // ---------------------------------------------- One date: find matching dates

  let minScore = 35;
  let years = 10;
  const STAR = `<span class="star" role="img" aria-label="Has a 36 out of 36 date">★</span>`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const place = (p) => `${p.nakshatra} in ${p.rashi}`;
  const unique = (list) => [...new Set(list)];
  const longDate = (iso, options) => format(Date.parse(iso), { timeZone: "UTC", day: "numeric", month: "short", ...options });
  const count = (windows) => {
    const n = new Set(windows.map((w) => w.date)).size;
    return `${n} ${n === 1 ? "date" : "dates"}`;
  };

  // Long lists are built only when their section is opened.
  let pending = [];
  function lazy(summary, build, open) {
    return `<details data-lazy="${pending.push(build) - 1}" ${open ? "open" : ""}><summary>${summary}</summary>${open ? build() : ""}</details>`;
  }
  result.addEventListener("toggle", (event) => {
    const section = event.target;
    if (section.open && section.childElementCount === 1) {
      section.insertAdjacentHTML("beforeend", pending[section.dataset.lazy]());
    }
  }, true);

  function hours(w, zone) {
    if (w.allDay) return "Any time";
    const end = clock(w.to, zone);
    return `${clock(w.from, zone)} to ${end === "00:00" ? "24:00" : end}`;
  }

  // Perfect scores go at the top: the closest to the known date first in view, the rest one click away.
  function perfectPanel(groups, role, birth, zone) {
    const group = groups.find((g) => g.windows.some((w) => w.total === 36));
    if (!group) return "";
    const all = group.windows.filter((w) => w.total === 36);
    const SHOWN = 12;
    const born = Date.parse(birth.date);
    const distance = (w) => Math.abs(Date.parse(w.date) - born);
    const closest = [...all].sort((a, b) => distance(a) - distance(b)).slice(0, SHOWN).sort((a, b) => a.from - b.from);
    const list = (windows) => `<ul>${windows.map((w) => `<li><strong>${longDate(w.date, { year: "numeric" })}</strong><span>${hours(w, zone)}</span></li>`).join("")}</ul>`;
    const condition = groups.length > 1 ? ` if the ${role} was born ${when(group.segment, birth)}` : "";
    return `<div class="perfect">
      <h3><span class="star" aria-hidden="true">★</span> Perfect 36 out of 36: ${count(all)}</h3>
      <p class="muted">${all.length > SHOWN ? `The ${SHOWN} closest to the ${role}'s date of birth` : "All perfect dates"}${condition}. A star marks each year that has one.</p>
      ${list(closest)}
      ${all.length > SHOWN ? lazy(`Show all ${count(all)}`, () => list(all)) : ""}
    </div>`;
  }

  function yearList(windows, zone, openYear) {
    const years = new Map();
    for (const w of windows) {
      const year = w.date.slice(0, 4);
      if (!years.has(year)) years.set(year, []);
      years.get(year).push(w);
    }
    return [...years].map(([year, list]) => lazy(
      `${year} ${list.some((w) => w.total === 36) ? STAR : ""} <span class="muted">(${count(list)})</span>`,
      () => `<div class="scroll"><table>
        <thead><tr><th scope="col">Date of birth</th><th scope="col">Born between</th><th scope="col">Moon</th><th scope="col">Score</th></tr></thead>
        <tbody>${list.map((w) => {
          return `<tr><td>${longDate(w.date, { weekday: "short" })}</td>
            <td>${hours(w, zone)}</td>
            <td>${w.profile.nakshatra}, ${w.profile.rashi}</td><td>${num(w.total)} / 36</td></tr>`;
        }).join("")}</tbody>
      </table></div>`, year === openYear)).join("");
  }

  function renderSearch(role, birth, zone, scroll) {
    const partner = role === "groom" ? "bride" : "groom";
    const r = G.findMatches(birth, role, { minScore, years, timeZone: zone });
    pending = [];
    const found = r.groups.some((g) => g.windows.length);
    const several = r.groups.length > 1;
    const options = unique([36, 35, 34, 33, 32, 30, 28, 25, minScore]).sort((a, b) => b - a);
    const full = (iso) => longDate(iso, { year: "numeric" });

    result.innerHTML = `
      <h2>Matching dates of birth for the ${partner}</h2>
      <p class="lead">Searched ${full(r.from)} to ${full(r.to)}, up to ${years} ${years === 1 ? "year" : "years"} either side of the ${role}'s date of birth.
        Times are for ${zone.replace(/_/g, " ")}.</p>
      ${perfectPanel(r.groups, role, birth, zone)}
      <div class="filter"><label for="min">Minimum score</label>
        <select id="min">${options.map((o) => `<option value="${o}" ${o === minScore ? "selected" : ""}>${num(o)}</option>`).join("")}</select></div>
      ${found ? "" : `<div class="notice"><p class="lead">No date can reach ${num(minScore)} with this ${role}'s Moon.
        The highest possible score is <strong>${num(r.best)}</strong>.</p>
        <button type="button" id="relax">Show dates scoring ${num(r.best)}</button></div>`}
      ${several ? `<p class="notice">The ${role}'s Moon changed position that day, so the matching dates depend on the birth time. Add it to see only the list that applies.</p>` : ""}
      ${r.groups.map((g) => {
        const who = `${cap(role)}${several ? ` born ${when(g.segment, birth)}` : ""}: ${place(g.segment.profile)}`;
        const body = g.windows.length
          ? `<p class="muted">${count(g.windows)}, when the Moon was in ${unique(g.placements.map((p) => `${place(p.profile)} (${num(p.total)})`)).join(", ")}.</p>
             ${yearList(g.windows, zone, birth.date.slice(0, 4))}`
          : `<p class="muted">Highest possible score is ${num(g.best)}, with ${unique(g.bestPlacements.map(place)).join(" or ")}.</p>`;
        return `<section class="group"><h3>${who}</h3>${body}</section>`;
      }).join("")}`;
    result.hidden = false;

    const rerun = (value) => {
      minScore = value;
      renderSearch(role, birth, zone, false);
      document.getElementById("min").focus({ preventScroll: true });
    };
    document.getElementById("min").addEventListener("change", (e) => rerun(Number(e.target.value)));
    const relax = document.getElementById("relax");
    if (relax) relax.addEventListener("click", () => rerun(r.best));
    if (scroll) result.scrollIntoView({ block: "start" });
  }

  // ------------------------------------------------------- Choosing what to do

  let mode = null; // "compare" (two dates) or "find" (one date)
  const switchButton = document.getElementById("switch");
  const role = () => form.elements.role.value;

  // Show the years the chosen range covers, as it is typed.
  function updateSpan() {
    const field = form.elements.years, year = Number(form.elements[role() + "Date"].value.slice(0, 4));
    document.getElementById("span").textContent = year >= 1900 && field.value && field.validity.valid
      ? `Searches ${Math.max(1900, year - Number(field.value))} to ${Math.min(2100, year + Number(field.value))}.`
      : "Choose from 1 to 50 years.";
  }
  form.addEventListener("input", updateSpan);

  function updateForm() {
    const finding = mode === "find";
    document.getElementById("role").hidden = !finding;
    for (const who of ["groom", "bride"]) form.querySelector(`fieldset.${who}`).hidden = finding && role() !== who;
    document.getElementById("range").hidden = !finding;
    updateSpan();
    switchButton.hidden = finding;
    document.getElementById("submit").textContent = finding ? "Find matching dates" : "Calculate score";
    document.getElementById("hint").textContent = finding
      ? "Finds partner dates scoring 35 or more. Add the birth time for an exact list."
      : "The Moon changes nakshatra about once a day. Add birth times for an exact score.";
  }

  const modeButtons = document.querySelectorAll(".mode");
  for (const button of modeButtons) {
    button.addEventListener("click", () => {
      if (mode === button.dataset.mode) return;
      mode = button.dataset.mode;
      for (const b of modeButtons) b.setAttribute("aria-pressed", String(b === button));
      // If only the bride was filled in while comparing, carry on with the bride.
      if (mode === "find" && !form.elements.groomDate.value && form.elements.brideDate.value) form.elements.role.value = "bride";
      form.hidden = false;
      errorBox.hidden = true;
      result.hidden = true;
      updateForm();
    });
  }

  function swapDetails() {
    for (const field of ["Date", "Time", "Zone"]) {
      const groom = form.elements["groom" + field], bride = form.elements["bride" + field];
      [groom.value, bride.value] = [bride.value, groom.value];
    }
  }
  function refresh() {
    errorBox.hidden = true;
    if (!result.hidden) form.requestSubmit();
  }

  // For details entered under the wrong person. A score already on screen is recalculated.
  switchButton.addEventListener("click", () => { swapDetails(); refresh(); });

  // Changing groom/bride keeps what was typed, unless that person already has their own details.
  document.getElementById("role").addEventListener("change", () => {
    if (!form.elements[role() + "Date"].value) swapDetails();
    updateForm();
    refresh();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    result.hidden = true;
    const births = {};
    const given = mode === "find" ? [role()] : ["groom", "bride"];
    for (const who of given) {
      const field = form.elements[who + "Date"];
      const time = form.elements[who + "Time"];
      let message = "";
      if (!field.value) message = `Enter the ${who}'s full date of birth.`;
      else if (field.value > today) message = `The ${who}'s date of birth is in the future.`;
      else if (field.value < "1900-01-01") message = `The ${who}'s date of birth must be 1900 or later.`;
      const bad = message ? field : time;
      if (!message && time.validity.badInput) message = `Finish the ${who}'s birth time, or clear it.`;
      if (message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
        bad.focus();
        return;
      }
      births[who] = { date: field.value, time: time.value, timeZone: form.elements[who + "Zone"].value };
    }
    if (mode === "find") {
      const field = form.elements.years;
      if (!field.value || !field.validity.valid) {
        errorBox.textContent = "Enter a search range from 1 to 50 whole years.";
        errorBox.hidden = false;
        field.focus();
        return;
      }
      years = Number(field.value);
    }
    try {
      if (mode === "find") {
        minScore = 35;
        const [who] = given;
        renderSearch(who, births[who], births[who].timeZone, true);
      } else {
        render(G.match(births.groom, births.bride), births.groom, births.bride);
      }
    } catch (e) {
      errorBox.textContent = e.message;
      errorBox.hidden = false;
    }
  });
})();
