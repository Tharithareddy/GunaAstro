# Guna Milan calculator

Calculates the Ashtakoota (36-point) Guna Milan score from two dates of birth.

**Run it:** open `index.html` in a browser. There is nothing to install, and birth details never leave the page.

**Test it:** `node --test` (Node 20 or later).

## How it works

`guna-milan.js` is the engine and has no UI code; `app.js` is the page.

1. Local birth time is converted to UTC, including historical offsets and daylight saving.
2. The Moon's longitude is computed (Meeus, ch. 47) and the Lahiri ayanamsa subtracted. Results agree with Swiss Ephemeris to within 0.005 degrees.
3. That gives the nakshatra and rashi, which are scored on the eight kootas.

Without a birth time, every minute of that day is considered. The page shows the most likely score, the possible range, and which times give which score.

### Finding dates from a single date of birth

Choose **Find matching dates** and enter one person's details. The app lists partner birth dates that score 35 or more, within the range you set (1 to 50 years either side, 10 by default). Any 36/36 dates are shown at the top, and their years are starred.

1. **Filter:** the zodiac has 38 distinct placements (nakshatra, rashi and vashya). All 38 are scored against the known Moon, and only those meeting the minimum are kept.
2. **Search:** the Moon's entry into and exit from each remaining placement is solved directly, about once every 27 days, instead of testing every date.

Only Rohini and Mrigashira in Vrishabha, and Purva and Uttara Ashadha in the second half of Dhanu, can reach 35. For anyone else the app says so and offers the highest score possible.

```js
const { match, findMatches } = require("./guna-milan.js");
const r = match({ date: "1995-08-15", time: "10:30" }, { date: "1997-02-10", timeZone: "Asia/Kolkata" });
r.best.total; r.min; r.max; r.best.kootas;

const s = findMatches({ date: "1995-08-15", time: "10:30" }, "groom", { minScore: 33, years: 10 });
s.groups[0].windows; // [{ date, from, to, allDay, profile, total }]
```

## Conventions

Traditions differ, so other calculators can give slightly different totals. To follow another tradition, edit the tables in `guna-milan.js`:

- **Vashya** (`VASHYA_POINTS`): varies most between sources.
- **Gana** (`GANA_POINTS`): Deva groom with Manushya bride scores 5; the reverse scores 6.
- **Yoni** (`YONI_POINTS`): the 4s and 0s are standard; the values in between vary.
- **Bhakoot and Nadi doshas** score 0. Common cancellations are noted but do not change the score.
