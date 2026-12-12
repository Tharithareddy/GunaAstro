const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../guna-milan.js");

const at = (nak, rashi) => {
  // A longitude inside both the given nakshatra and rashi (0-based).
  const lo = Math.max(nak*360/27, rashi*30), hi = Math.min((nak + 1)*360/27, (rashi + 1)*30);
  assert.ok(hi > lo, "nakshatra and rashi must overlap");
  return G.profileFromLongitude((lo + hi)/2);
};
const points = (r) => Object.fromEntries(r.kootas.map((k) => [k.name, k.points]));

test("Moon longitude matches Meeus example 47.a", () => {
  const T = (2448724.5 - 2451545)/36525;
  assert.ok(Math.abs(G.moonMeanEquinoxLongitude(T) - 133.162655) < 1e-5);
});

// Reference values: Swiss Ephemeris, SIDM_LAHIRI.
test("sidereal Moon matches Swiss Ephemeris", () => {
  for (const [iso, expected] of require("./swisseph-reference.json")) {
    const diff = Math.abs(((G.siderealMoon(Date.parse(iso)) - expected + 540) % 360) - 180);
    assert.ok(diff < 0.01, `${iso}: off by ${diff} degrees`);
  }
});

test("local time conversion, including DST and historical offsets", () => {
  const utc = (w, z) => new Date(G.wallToUtc(Date.parse(w + "Z"), z)).toISOString();
  assert.equal(utc("1995-08-15T10:30:00", "Asia/Kolkata"), "1995-08-15T05:00:00.000Z");
  assert.equal(utc("1943-06-01T12:00:00", "Asia/Kolkata"), "1943-06-01T05:30:00.000Z"); // wartime +6:30
  assert.equal(utc("2000-07-01T12:00:00", "America/New_York"), "2000-07-01T16:00:00.000Z");
  assert.equal(utc("2000-01-01T12:00:00", "America/New_York"), "2000-01-01T17:00:00.000Z");
});

test("yoni table is symmetric with exactly the seven enemy pairs at zero", () => {
  const Y = G.YONI_POINTS; let zeros = 0;
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
    assert.equal(Y[i][j], Y[j][i], `${i},${j}`);
    assert.equal(Y[i][j] === 4, i === j);
    if (i < j && Y[i][j] === 0) zeros++;
  }
  assert.equal(zeros, 7);
});

test("identical Moons score 28: everything except Nadi", () => {
  const p = at(0, 0);
  const r = G.score(p, p);
  assert.equal(r.total, 28);
  assert.equal(points(r).Nadi, 0);
});

test("hand-worked pair: groom Ashwini/Mesha, bride Rohini/Vrishabha", () => {
  // Tara: bride to groom counts 25 stars, 25 mod 9 = 7 (Vadha), so only one direction scores.
  const r = G.score(at(0, 0), at(3, 1));
  assert.deepEqual(points(r), {
    Varna: 1, Vashya: 2, Tara: 1.5, Yoni: 3, "Graha Maitri": 3, Gana: 5, Bhakoot: 0, Nadi: 8,
  });
  assert.equal(r.total, 23.5);
});

test("direction matters for Varna and Gana", () => {
  const r = points(G.score(at(3, 1), at(0, 0)));
  assert.equal(r.Varna, 0);
  assert.equal(r.Gana, 6);
});

test("every possible pair stays within each koota's limits", () => {
  const all = [];
  for (let d = 0.5; d < 360; d += 1) all.push(G.profileFromLongitude(d));
  for (const g of all) for (const b of all) for (const k of G.score(g, b).kootas)
    assert.ok(k.points >= 0 && k.points <= k.max, `${k.name} = ${k.points}`);
});

test("unknown birth time returns the range and contains the known-time result", () => {
  const g = { date: "1995-08-15" }, b = { date: "1997-02-10" };
  const r = G.match(g, b);
  assert.ok(Math.abs(r.outcomes.reduce((s, o) => s + o.probability, 0) - 1) < 1e-9);
  for (const time of ["00:00", "07:10", "13:45", "23:59"]) {
    const exact = G.match({ ...g, time }, { ...b, time });
    assert.equal(exact.outcomes.length, 1);
    assert.ok(exact.best.total >= r.min && exact.best.total <= r.max);
  }
});

test("invalid dates are rejected", () => {
  for (const date of ["", "1995-02-30", "1850-01-01"])
    assert.throws(() => G.birthSegments({ date }));
});

test("only four Moon placements can reach 35 points", () => {
  assert.equal(G.PLACEMENTS.length, 38);
  const able = G.PLACEMENTS.filter((a) => G.PLACEMENTS.some((b) => G.score(a.profile, b.profile).total >= 35));
  assert.deepEqual(able.map((p) => `${p.profile.nakshatra}/${p.profile.rashi}`),
    ["Rohini/Vrishabha", "Mrigashira/Vrishabha", "Purva Ashadha/Dhanu", "Uttara Ashadha/Dhanu"]);
});

// The shortcut search must agree with scoring every moment the slow way.
for (const [role, birth, minScore, timeZone] of [
  ["groom", { date: "1995-08-20", time: "12:00" }, 25, "Asia/Kolkata"],
  ["bride", { date: "1990-01-10", time: "06:00" }, 28, "America/New_York"],
  ["groom", { date: "1996-02-29", time: "18:00" }, 31, "Asia/Kolkata"],
]) {
  test(`date search agrees with brute force: ${role} ${birth.date}, ${minScore}+`, () => {
    const r = G.findMatches(birth, role, { minScore, timeZone });
    const { segment, windows } = r.groups[0];
    const start = G.wallToUtc(Date.parse(r.from), timeZone);
    const end = G.wallToUtc(Date.parse(r.to) + 86400000, timeZone);
    let i = 0, hits = 0;
    for (let t = start; t < end; t += 37*60000) {
      const p = G.profileFromLongitude(G.siderealMoon(t));
      const total = (role === "groom" ? G.score(segment.profile, p) : G.score(p, segment.profile)).total;
      while (i < windows.length && windows[i].to <= t) i++;
      const listed = i < windows.length && windows[i].from <= t;
      // Windows are trimmed to whole minutes, so ignore samples within a minute of an edge.
      const nearEdge = [windows[i - 1], windows[i]].some((w) => w && (Math.abs(w.from - t) <= 61000 || Math.abs(w.to - t) <= 61000));
      if (!nearEdge) {
        assert.equal(listed, total >= minScore, new Date(t).toISOString());
        if (listed) { assert.equal(windows[i].total, total); hits++; }
      }
    }
    assert.ok(hits > 0);
  });
}

test("date search covers ten years either side and honours 35+", () => {
  // Find a day whose noon Moon is in Rohini, which can reach 36.
  let date;
  for (let t = Date.UTC(1995, 0, 1, 6, 30); !date; t += 86400000)
    if (G.profileFromLongitude(G.siderealMoon(t)).nakshatra === "Rohini") date = new Date(t).toISOString().slice(0, 10);
  const r = G.findMatches({ date, time: "12:00" }, "groom");
  assert.equal(r.from, date.replace("1995", "1985"));
  assert.equal(r.to, date.replace("1995", "2005"));
  assert.ok(r.groups[0].windows.length > 250);
  for (const w of r.groups[0].windows) {
    assert.ok(w.date >= r.from && w.date <= r.to);
    const time = new Date(w.from + 5.5*3600000).toISOString().slice(11, 16);
    assert.equal(G.match({ date, time: "12:00" }, { date: w.date, time }).best.total, 36);
  }
});

test("search range is adjustable, validated and kept within 1900-2100", () => {
  const birth = { date: "1995-01-13", time: "12:00" };
  const span = (years, date = birth.date) => { const r = G.findMatches({ ...birth, date }, "groom", { years }); return [r.from, r.to]; };
  assert.deepEqual(span(3), ["1992-01-13", "1998-01-13"]);
  assert.deepEqual(span(50, "1910-05-01"), ["1900-01-01", "1960-05-01"]);
  assert.deepEqual(span(50, "2080-05-01"), ["2030-05-01", "2100-12-31"]);
  for (const years of [0, 51, 2.5, NaN]) assert.throws(() => G.findMatches(birth, "groom", { years }));
});
