/*
 * Guna Milan (Ashtakoota) engine. No dependencies; works in browsers and Node.
 *
 * birth date/time -> UTC -> Moon's sidereal longitude (Lahiri) -> nakshatra + rashi -> 8 kootas
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.GunaMilan = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---------------------------------------------------------------- Astronomy

  const RAD = Math.PI / 180;
  const norm360 = (x) => ((x % 360) + 360) % 360;

  // Periodic terms for the Moon's longitude (Meeus, Astronomical Algorithms, table 47.A).
  // [D, M, M', F, coefficient in 1e-6 degrees]
  const MOON_TERMS = [
    [0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],
    [0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],
    [2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],
    [0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],
    [4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],
    [2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],
    [2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],
    [2,0,-1,2,-2602],[2,-1,-2,0,2390],[1,0,1,0,-2348],[2,-2,0,0,2236],
    [0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],[2,0,1,-2,-1773],
    [2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892],
    [2,1,1,0,-810],[4,-1,-2,0,759],[0,2,-1,0,-713],[2,2,-1,0,-700],
    [2,1,-2,0,691],[2,-1,0,-2,596],[4,0,1,0,549],[0,0,4,0,537],
    [4,-1,0,0,520],[1,0,-2,0,-487],[2,1,0,-2,-399],[0,0,2,-2,-381],
    [1,1,1,0,351],[3,0,-2,0,-340],[4,0,-3,0,330],[2,-1,2,0,327],
    [0,2,1,0,-323],[1,1,-1,0,299],[2,0,3,0,294],
  ];

  // Terrestrial Time minus UT, in seconds (Espenak & Meeus polynomials, 1900 onwards).
  function deltaT(year) {
    let t;
    if (year < 1920) { t = year - 1900; return -2.79 + 1.494119*t - 0.0598939*t**2 + 0.0061966*t**3 - 0.000197*t**4; }
    if (year < 1941) { t = year - 1920; return 21.20 + 0.84493*t - 0.0761*t**2 + 0.0020936*t**3; }
    if (year < 1961) { t = year - 1950; return 29.07 + 0.407*t - t**2/233 + t**3/2547; }
    if (year < 1986) { t = year - 1975; return 45.45 + 1.067*t - t**2/260 - t**3/718; }
    if (year < 2005) { t = year - 2000; return 63.86 + 0.3345*t - 0.060374*t**2 + 0.0017275*t**3 + 0.000651814*t**4 + 0.00002373599*t**5; }
    t = year - 2000;
    return 62.92 + 0.32217*t + 0.005589*t**2;
  }

  /** Geocentric Moon longitude in degrees, mean equinox of date. T = Julian centuries TT from J2000. */
  function moonMeanEquinoxLongitude(T) {
    const L = 218.3164477 + 481267.88123421*T - 0.0015786*T**2 + T**3/538841 - T**4/65194000;
    const D = 297.8501921 + 445267.1114034*T - 0.0018819*T**2 + T**3/545868 - T**4/113065000;
    const M = 357.5291092 + 35999.0502909*T - 0.0001536*T**2 + T**3/24490000;
    const Mp = 134.9633964 + 477198.8675055*T + 0.0087414*T**2 + T**3/69699 - T**4/14712000;
    const F = 93.2720950 + 483202.0175233*T - 0.0036539*T**2 - T**3/3526000 + T**4/863310000;
    const E = 1 - 0.002516*T - 0.0000074*T**2;
    const A1 = 119.75 + 131.849*T;
    const A2 = 53.09 + 479264.290*T;

    let sum = 3958*Math.sin(A1*RAD) + 1962*Math.sin((L - F)*RAD) + 318*Math.sin(A2*RAD);
    for (const [d, m, mp, f, c] of MOON_TERMS) {
      sum += c * E**Math.abs(m) * Math.sin((d*D + m*M + mp*Mp + f*F)*RAD);
    }
    return norm360(L + sum/1e6);
  }

  /** Lahiri (Chitrapaksha) ayanamsa in degrees, without nutation. */
  function lahiriAyanamsa(T) {
    return 23.857092 + (5028.796195*T + 1.1054348*T**2)/3600;
  }

  /** Sidereal (Lahiri) Moon longitude for a UTC instant in epoch milliseconds. */
  function siderealMoon(utcMs) {
    const jdUt = utcMs/86400000 + 2440587.5;
    const year = 2000 + (jdUt - 2451545)/365.25;
    const T = (jdUt + deltaT(year)/86400 - 2451545)/36525;
    // Nutation shifts both the Moon and the ayanamsa equally, so it cancels out here.
    return norm360(moonMeanEquinoxLongitude(T) - lahiriAyanamsa(T));
  }

  // -------------------------------------------------------------- Local time

  const formatters = new Map();
  function zoneOffsetMs(utcMs, timeZone) {
    let f = formatters.get(timeZone);
    if (!f) {
      f = new Intl.DateTimeFormat("en-US", {
        timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
        hour: "numeric", minute: "numeric", second: "numeric",
      });
      formatters.set(timeZone, f);
    }
    const p = {};
    for (const { type, value } of f.formatToParts(utcMs)) p[type] = Number(value);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs/1000)*1000;
  }

  function parseDate(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || "");
    if (!m) throw new Error("Enter a date of birth as YYYY-MM-DD.");
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const check = new Date(Date.UTC(y, mo - 1, d));
    if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) throw new Error("That date does not exist.");
    if (y < 1900 || y > 2100) throw new Error("Enter a year between 1900 and 2100.");
    return [y, mo, d];
  }

  /** Wall-clock time in an IANA zone -> UTC ms. Historical offsets and DST come from the runtime. */
  function wallToUtc(wallMs, timeZone) {
    let utc = wallMs - zoneOffsetMs(wallMs, timeZone);
    utc = wallMs - zoneOffsetMs(utc, timeZone);
    return utc;
  }

  // --------------------------------------------------------- Nakshatra, rashi

  // [name, gana, yoni]
  const NAKSHATRAS = [
    ["Ashwini","Deva","Horse"],["Bharani","Manushya","Elephant"],["Krittika","Rakshasa","Sheep"],
    ["Rohini","Manushya","Serpent"],["Mrigashira","Deva","Serpent"],["Ardra","Manushya","Dog"],
    ["Punarvasu","Deva","Cat"],["Pushya","Deva","Sheep"],["Ashlesha","Rakshasa","Cat"],
    ["Magha","Rakshasa","Rat"],["Purva Phalguni","Manushya","Rat"],["Uttara Phalguni","Manushya","Cow"],
    ["Hasta","Deva","Buffalo"],["Chitra","Rakshasa","Tiger"],["Swati","Deva","Buffalo"],
    ["Vishakha","Rakshasa","Tiger"],["Anuradha","Deva","Deer"],["Jyeshtha","Rakshasa","Deer"],
    ["Mula","Rakshasa","Dog"],["Purva Ashadha","Manushya","Monkey"],["Uttara Ashadha","Manushya","Mongoose"],
    ["Shravana","Deva","Monkey"],["Dhanishta","Rakshasa","Lion"],["Shatabhisha","Rakshasa","Horse"],
    ["Purva Bhadrapada","Manushya","Lion"],["Uttara Bhadrapada","Manushya","Cow"],["Revati","Deva","Elephant"],
  ];

  // Nadi runs Adi-Madhya-Antya, then Antya-Madhya-Adi, repeating every six nakshatras.
  const NADI_CYCLE = ["Adi","Madhya","Antya","Antya","Madhya","Adi"];

  // [Sanskrit, English, varna, lord]
  const RASHIS = [
    ["Mesha","Aries","Kshatriya","Mars"],["Vrishabha","Taurus","Vaishya","Venus"],
    ["Mithuna","Gemini","Shudra","Mercury"],["Karka","Cancer","Brahmin","Moon"],
    ["Simha","Leo","Kshatriya","Sun"],["Kanya","Virgo","Vaishya","Mercury"],
    ["Tula","Libra","Shudra","Venus"],["Vrishchika","Scorpio","Brahmin","Mars"],
    ["Dhanu","Sagittarius","Kshatriya","Jupiter"],["Makara","Capricorn","Vaishya","Saturn"],
    ["Kumbha","Aquarius","Shudra","Saturn"],["Meena","Pisces","Brahmin","Jupiter"],
  ];

  function vashyaOf(rashi, degreeInSign) {
    if (rashi === 8) return degreeInSign < 15 ? "Manava" : "Chatushpada";
    if (rashi === 9) return degreeInSign < 15 ? "Chatushpada" : "Jalachara";
    return ["Chatushpada","Chatushpada","Manava","Jalachara","Vanachara","Manava",
            "Manava","Keeta",null,null,"Manava","Jalachara"][rashi];
  }

  /** Everything the kootas need, from the Moon's sidereal longitude. */
  function profileFromLongitude(longitude) {
    const lon = norm360(longitude);
    const n = Math.floor(lon*27/360);
    const r = Math.floor(lon/30);
    const [nakshatra, gana, yoni] = NAKSHATRAS[n];
    const [rashi, rashiEnglish, varna, lord] = RASHIS[r];
    return {
      longitude: lon, nakshatraIndex: n, nakshatra, pada: Math.floor(lon*108/360) % 4 + 1,
      rashiIndex: r, rashi, rashiEnglish, varna, lord, gana, yoni,
      vashya: vashyaOf(r, lon - r*30), nadi: NADI_CYCLE[n % 6],
    };
  }

  // ----------------------------------------------------------- Koota tables

  const VARNA_RANK = { Brahmin: 4, Kshatriya: 3, Vaishya: 2, Shudra: 1 };

  // Rows = bride, columns = groom. Published Vashya tables differ in some cells.
  const VASHYA = ["Chatushpada","Manava","Jalachara","Vanachara","Keeta"];
  const VASHYA_POINTS = [
    [2, 1,   1,   0, 1],
    [1, 2,   0.5, 0, 1],
    [1, 0.5, 2,   1, 1],
    [0, 0,   1,   2, 0],
    [1, 0,   1,   0, 2],
  ];

  // Rows = bride, columns = groom.
  const GANA = ["Deva","Manushya","Rakshasa"];
  const GANA_POINTS = [[6, 6, 0], [5, 6, 0], [1, 0, 6]];

  const YONI = ["Horse","Elephant","Sheep","Serpent","Dog","Cat","Rat","Cow","Buffalo","Tiger","Deer","Monkey","Mongoose","Lion"];
  const YONI_POINTS = [
    [4,2,2,3,2,2,2,1,0,1,3,3,2,1],
    [2,4,3,3,2,2,2,2,3,1,2,3,2,0],
    [2,3,4,2,1,2,1,3,3,1,2,0,3,1],
    [3,3,2,4,2,1,1,1,1,2,2,2,0,2],
    [2,2,1,2,4,2,1,2,2,1,0,2,1,1],
    [2,2,2,1,2,4,0,2,2,1,3,3,2,1],
    [2,2,1,1,1,0,4,2,2,2,2,2,1,2],
    [1,2,3,1,2,2,2,4,3,0,3,2,2,1],
    [0,3,3,1,2,2,2,3,4,1,2,2,2,1],
    [1,1,1,2,1,1,2,0,1,4,1,1,2,1],
    [3,2,2,2,0,3,2,3,2,1,4,2,2,1],
    [3,3,0,2,2,3,2,2,2,1,2,4,3,2],
    [2,2,3,0,1,2,1,2,2,2,2,3,4,2],
    [1,0,1,2,1,1,2,1,1,1,1,2,2,4],
  ];

  // Natural (naisargika) planetary relationships; anything unlisted is neutral.
  const FRIENDS = {
    Sun: ["Moon","Mars","Jupiter"], Moon: ["Sun","Mercury"], Mars: ["Sun","Moon","Jupiter"],
    Mercury: ["Sun","Venus"], Jupiter: ["Sun","Moon","Mars"], Venus: ["Mercury","Saturn"], Saturn: ["Mercury","Venus"],
  };
  const ENEMIES = {
    Sun: ["Venus","Saturn"], Moon: [], Mars: ["Mercury"], Mercury: ["Moon"],
    Jupiter: ["Mercury","Venus"], Venus: ["Sun","Moon"], Saturn: ["Sun","Moon","Mars"],
  };
  const relation = (a, b) => a === b || FRIENDS[a].includes(b) ? "F" : ENEMIES[a].includes(b) ? "E" : "N";
  const MAITRI_POINTS = { FF: 5, FN: 4, NN: 3, EF: 1, EN: 0.5, EE: 0 };
  const maitri = (a, b) => MAITRI_POINTS[[relation(a, b), relation(b, a)].sort().join("")];

  // ---------------------------------------------------------------- Scoring

  /** Score two profiles. Roles matter: Varna, Vashya and Gana are directional. */
  function score(groom, bride) {
    const kootas = [];
    const add = (name, meaning, max, points, g, b, note) =>
      kootas.push({ name, meaning, max, points, groom: g, bride: b, note: note || "" });

    add("Varna", "Temperament and outlook", 1,
      VARNA_RANK[groom.varna] >= VARNA_RANK[bride.varna] ? 1 : 0, groom.varna, bride.varna);

    add("Vashya", "Mutual influence", 2,
      VASHYA_POINTS[VASHYA.indexOf(bride.vashya)][VASHYA.indexOf(groom.vashya)], groom.vashya, bride.vashya);

    // Count nakshatras inclusively in each direction; the 3rd, 5th and 7th taras are unfavourable.
    const TARAS = ["Janma","Sampat","Vipat","Kshema","Pratyari","Sadhaka","Vadha","Mitra","Ati Mitra"];
    const tara = (from, to) => (to.nakshatraIndex - from.nakshatraIndex + 27) % 9;
    const taraPoints = (t) => (t === 2 || t === 4 || t === 6 ? 0 : 1.5);
    const groomTara = tara(bride, groom), brideTara = tara(groom, bride);
    add("Tara", "Health and fortune", 3, taraPoints(groomTara) + taraPoints(brideTara), TARAS[groomTara], TARAS[brideTara]);

    add("Yoni", "Physical affinity", 4,
      YONI_POINTS[YONI.indexOf(groom.yoni)][YONI.indexOf(bride.yoni)], groom.yoni, bride.yoni);

    add("Graha Maitri", "Friendship of the Moon-sign lords", 5, maitri(groom.lord, bride.lord), groom.lord, bride.lord);

    add("Gana", "Nature and behaviour", 6,
      GANA_POINTS[GANA.indexOf(bride.gana)][GANA.indexOf(groom.gana)], groom.gana, bride.gana);

    const gap = (groom.rashiIndex - bride.rashiIndex + 12) % 12;
    const axis = { 1: "2/12", 11: "2/12", 4: "5/9", 8: "5/9", 5: "6/8", 7: "6/8" }[gap];
    let note = "";
    if (axis) {
      note = `Bhakoot dosha (${axis} positions).`;
      if (groom.lord === bride.lord) note += " Often treated as cancelled, because both signs share the same lord.";
      else if (maitri(groom.lord, bride.lord) === 5) note += " Often treated as cancelled, because the sign lords are mutual friends.";
    }
    add("Bhakoot", "Relative position of the Moon signs", 7, axis ? 0 : 7, groom.rashi, bride.rashi, note);

    const sameNadi = groom.nadi === bride.nadi;
    note = "";
    if (sameNadi) {
      note = "Nadi dosha (same nadi).";
      const sameStar = groom.nakshatraIndex === bride.nakshatraIndex;
      const sameSign = groom.rashiIndex === bride.rashiIndex;
      if (sameStar !== sameSign) note += sameStar
        ? " Often treated as cancelled: same nakshatra, different signs."
        : " Often treated as cancelled: same sign, different nakshatras.";
    }
    add("Nadi", "Constitution and progeny", 8, sameNadi ? 0 : 8, groom.nadi, bride.nadi, note);

    return { total: kootas.reduce((s, k) => s + k.points, 0), max: 36, kootas };
  }

  function verdict(total) {
    if (total < 18) return "Below the traditional minimum of 18";
    if (total < 25) return "Acceptable match";
    if (total < 33) return "Good match";
    return "Excellent match";
  }

  /**
   * All Moon positions possible for a birth, as segments that could score differently.
   * Known time -> one segment. Unknown time -> the local day, split where the Moon changes group.
   * birth: { date: "YYYY-MM-DD", time?: "HH:MM", timeZone?: IANA name }
   */
  function birthSegments({ date, time, timeZone = "Asia/Kolkata" }) {
    const [y, mo, d] = parseDate(date);
    if (time) {
      const m = /^([01]\d|2[0-3]):([0-5]\d)/.exec(time);
      if (!m) throw new Error("Enter the birth time as HH:MM.");
      const utc = wallToUtc(Date.UTC(y, mo - 1, d, Number(m[1]), Number(m[2])), timeZone);
      return [{ from: utc, to: utc, share: 1, profile: profileFromLongitude(siderealMoon(utc)) }];
    }
    const start = wallToUtc(Date.UTC(y, mo - 1, d), timeZone);
    const end = wallToUtc(Date.UTC(y, mo - 1, d + 1), timeZone);
    const step = 60000;
    const segments = [];
    let key = null;
    for (let t = start; t < end; t += step) {
      const p = profileFromLongitude(siderealMoon(t));
      const k = `${p.nakshatraIndex}|${p.rashiIndex}|${p.vashya}`;
      if (k !== key) { segments.push({ from: t, to: t }); key = k; }
      segments[segments.length - 1].to = Math.min(t + step, end);
    }
    for (const s of segments) {
      s.share = (s.to - s.from)/(end - start);
      s.profile = profileFromLongitude(siderealMoon((s.from + s.to)/2));
    }
    return segments;
  }

  /** Main entry point. Outcomes are sorted most likely first; there is only one if nothing is uncertain. */
  function match(groomBirth, brideBirth) {
    const outcomes = [];
    for (const g of birthSegments(groomBirth)) for (const b of birthSegments(brideBirth)) {
      outcomes.push({ groom: g, bride: b, probability: g.share*b.share, ...score(g.profile, b.profile) });
    }
    outcomes.sort((a, b) => b.probability - a.probability);
    const totals = outcomes.map((o) => o.total);
    return { best: outcomes[0], outcomes, min: Math.min(...totals), max: Math.max(...totals) };
  }

  // ------------------------------------------------- Search for matching dates

  const DAY = 86400000;
  const MOON_SPEED = 13.176358/DAY; // mean degrees per millisecond
  const signed = (deg) => norm360(deg + 180) - 180;

  // The zodiac cut wherever nakshatra, rashi or vashya changes. A score depends only on these placements.
  const PLACEMENTS = (() => {
    const cuts = [255, 285];
    for (let i = 0; i < 27; i++) cuts.push(i*360/27);
    for (let i = 0; i < 12; i++) cuts.push(i*30);
    const sorted = cuts.sort((a, b) => a - b).filter((c, i, all) => i === 0 || c - all[i - 1] > 1e-9);
    return sorted.map((from, i) => {
      const to = i + 1 < sorted.length ? sorted[i + 1] : 360;
      return { from, to, profile: profileFromLongitude((from + to)/2) };
    });
  })();

  /** The instant nearest to `guess` (within about half a lunar month) when the Moon is at `longitude`. */
  function moonCrossing(longitude, guess) {
    let t = guess;
    for (let i = 0; i < 12; i++) {
      const step = signed(longitude - siderealMoon(t))/MOON_SPEED;
      t += step;
      if (Math.abs(step) < 50) break;
    }
    return t;
  }

  /** Every [start, end] during which the Moon is inside a placement, overlapping the given UTC range. */
  function moonPasses(placement, rangeStart, rangeEnd) {
    const passes = [];
    const origin = rangeStart - 3*DAY; // early enough to catch a pass already under way
    let start = moonCrossing(placement.from, origin + norm360(placement.from - siderealMoon(origin))/MOON_SPEED);
    while (start < rangeEnd) {
      const end = moonCrossing(placement.to, start + (placement.to - placement.from)/MOON_SPEED);
      if (end > rangeStart) passes.push([Math.max(start, rangeStart), Math.min(end, rangeEnd)]);
      start = moonCrossing(placement.from, start + 360/MOON_SPEED);
    }
    return passes;
  }

  const isoDate = (wallMs) => new Date(wallMs).toISOString().slice(0, 10);

  /**
   * Given one birth, find partner birth dates scoring at least minScore, within +/- years.
   * role: "groom" or "bride", the role of the known person.
   * Returns one group per possible Moon placement of the known person (several if the time is unknown):
   *   { segment, best, bestPlacements, placements: [{ profile, total }], windows: [{ date, from, to, allDay, profile, total }] }
   */
  function findMatches(birth, role, { minScore = 35, years = 10, timeZone = "Asia/Kolkata" } = {}) {
    const [y, mo, d] = parseDate(birth.date);
    if (!Number.isInteger(years) || years < 1 || years > 50) throw new Error("Enter a search range from 1 to 50 whole years.");
    const shifted = (n) => {
      const lastDay = new Date(Date.UTC(y + n, mo, 0)).getUTCDate(); // 29 Feb becomes 28 Feb
      return Date.UTC(y + n, mo - 1, Math.min(d, lastDay));
    };
    const firstDay = Math.max(shifted(-years), Date.UTC(1900, 0, 1));
    const lastDay = Math.min(shifted(years), Date.UTC(2100, 11, 31));
    const rangeStart = wallToUtc(firstDay, timeZone);
    const rangeEnd = wallToUtc(lastDay + DAY, timeZone);
    const passCache = new Map();
    const midnights = new Map(); // time zone lookups are slow, and the same days recur
    const midnight = (day) => {
      if (!midnights.has(day)) midnights.set(day, wallToUtc(day, timeZone));
      return midnights.get(day);
    };

    const groups = birthSegments(birth).map((segment) => {
      // 1. Filter: score all placements and keep the compatible ones. No dates involved yet.
      const scored = PLACEMENTS.map((placement) => ({
        placement, profile: placement.profile,
        total: (role === "groom" ? score(segment.profile, placement.profile) : score(placement.profile, segment.profile)).total,
      })).sort((a, b) => b.total - a.total);
      const placements = scored.filter((s) => s.total >= minScore);

      // 2. Search: find when the Moon was in those placements, split into local calendar days.
      const windows = [];
      for (const { placement, profile, total } of placements) {
        if (!passCache.has(placement)) passCache.set(placement, moonPasses(placement, rangeStart, rangeEnd));
        for (const [start, end] of passCache.get(placement)) {
          let day = Math.floor(start/DAY)*DAY - DAY; // at or before the local date in any time zone
          while (midnight(day + DAY) <= start) day += DAY;
          for (; ; day += DAY) {
            const dayStart = midnight(day), dayEnd = midnight(day + DAY);
            if (dayStart >= end) break;
            // Round inwards, so every whole minute listed really is inside the window.
            const from = Math.max(dayStart, Math.ceil(start/60000)*60000);
            const to = Math.min(dayEnd, Math.floor(end/60000)*60000);
            if (to > from) windows.push({ date: isoDate(day), from, to, allDay: from === dayStart && to === dayEnd, profile, total });
          }
        }
      }
      windows.sort((a, b) => a.from - b.from);
      return {
        segment, best: scored[0].total,
        bestPlacements: scored.filter((s) => s.total === scored[0].total).map((s) => s.profile),
        placements: placements.map(({ profile, total }) => ({ profile, total })), windows,
      };
    });
    return { from: isoDate(firstDay), to: isoDate(lastDay), minScore, best: Math.max(...groups.map((g) => g.best)), groups };
  }

  return {
    match, findMatches, PLACEMENTS, score, verdict, birthSegments, profileFromLongitude, siderealMoon, wallToUtc,
    moonMeanEquinoxLongitude, NAKSHATRAS, RASHIS, YONI_POINTS,
  };
});
