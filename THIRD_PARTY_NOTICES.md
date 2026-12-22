# Third-Party Notices

This project includes star and constellation data generated from **`d3-celestial`** (a `devDependency` processed offline by `scripts/build-stars.mjs`) NGC/IC data generated from **OpenNGC** (`scripts/build-ngc.mjs`) and land outlines generated from **Natural Earth** (`scripts/build-land.mjs`). It also shows satellite orbits downloaded from **CelesTrak**.

---

## d3-celestial (Star & Constellation Data)

- **Author:** Olaf Frohn
- **Source:** https://github.com/ofrohn/d3-celestial (`npm: d3-celestial`)
- **Files used during generation:**
  - `data/stars.6.json` (stars down to ~6 mag, derived from Hipparcos/Tycho)
  - `data/starnames.json` (proper names and Bayer/Flamsteed designations)
  - `data/constellations.json` (IAU constellations metadata and label coordinates)
  - `data/constellations.lines.json` (constellation stick-line coordinates)
- **Generated output in repository:** `src/data/stars-extended.json`
- **License:** BSD-3-Clause

### BSD-3-Clause License Text

```text
Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors
   may be used to endorse or promote products derived from this software without
   specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

---

## OpenNGC (NGC/IC catalog)

- **Author:** Mattia Verga
- **Source:** https://github.com/mattiaverga/OpenNGC, release `v20260501`, file `database_files/NGC.csv`
- **License:** Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/
- **Generated output in repository:** `src/data/ngc-ic.json`. It is adapted material and is licensed under **CC BY-SA 4.0** as well. The rest of the project is not under that license.
- **Changes:** selected objects down to 12 mag and nebulae without a magnitude from 10′ up; selected columns; decimal coordinates; Polish constellation names; objects already present in the app replaced by redirects; one wrong common name (IC 434 "Flame Nebula") removed, a leading "the" dropped from names.
- **Disclaimer:** the data is provided as is, without warranties (section 5 of the license).
- **OpenNGC's own sources:** NASA/IPAC Extragalactic Database (NED), HyperLEDA, SIMBAD (CDS, Strasbourg), HEASARC, Harold Corwin's NGC/IC Positions and Notes.

## NOAA Space Weather Prediction Center (Kp index, Kp forecast, solar wind)

- **Source:** https://services.swpc.noaa.gov/ (fetched at runtime; samples saved in `tests/fixtures/noaa-*.json`)
- **Auroral oval and G-scale thresholds:** https://www.spaceweather.gov/content/tips-viewing-aurora, https://www.spaceweather.gov/noaa-scales-explanation
- **License:** U.S. Government work. SWPC is part of the National Weather Service, whose web content is in the public domain unless noted otherwise (https://www.weather.gov/disclaimer). NOAA does not endorse this project.

## NOAA National Centers for Environmental Information (geomagnetic pole, WMM2025)

- **Source:** https://www.ncei.noaa.gov/products/wandering-geomagnetic-poles
- **License:** U.S. Government work, public domain.

---

## CelesTrak (satellite orbits)

- **Author:** Dr. T.S. Kelso, CelesTrak
- **Source:** https://celestrak.org/NORAD/elements/ (groups `active` and `stations`, CSV)
- **Terms:** usage policy at https://celestrak.org/usage-policy.php. The proxy (`api/proxy.ts`) downloads each group at most once per 2 hours and pauses after an error.
- **Use:** downloaded while the app is running, reduced to the columns needed by SGP4. The Orbit tab names the source.
- **In repository:** `tests/fixtures/celestrak-active-2026-12-22.csv` (50 objects) and `tests/fixtures/celestrak-stations-2026-12-22.csv` (17 objects), used only by tests.

---

## Natural Earth (land outlines)

- **Source:** https://www.naturalearthdata.com/, 1:110m land, taken from the npm package `world-atlas` (devDependency, by Mike Bostock, ISC license)
- **License:** public domain, https://www.naturalearthdata.com/about/terms-of-use/
- **Generated output in repository:** `src/data/land-outline.json`

---

## NASA (ISS ephemeris, tests only)

- **Source:** public ISS trajectory data, file created 2026-12-18, https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt
- **In repository:** four positions in `tests/fixtures/orbit-reference-2026-12-22.json`
- **License:** NASA material is generally not subject to copyright in the United States. No endorsement by NASA is implied.

---

## NASA (text and pictures of news articles)

- **Source:** RSS feeds of single articles on https://www.nasa.gov/ and https://science.nasa.gov/, read while the app is running by `api/nasa-article.ts`
- **Guidelines:** https://www.nasa.gov/nasa-brand-center/images-and-media/. NASA content is generally not subject to copyright in the United States. Material of other authors is, so the function leaves out articles by authors outside NASA, JPL, NIAC and APOD articles, articles with a rights notice, and pictures credited to anyone else.
- **Use:** the source and a link to the original are shown with every article. The NASA logo is not used. Galacti is not affiliated with NASA and no endorsement is implied.
- **In repository:** `tests/fixtures/nasa-article-2026-12-21.xml`, one NASA press release, used only by tests.

---

## htmlparser2

- **Author:** Felix Böhm and contributors
- **Source:** https://github.com/fb55/htmlparser2
- **License:** MIT. Its dependencies `domhandler`, `domutils`, `domelementtype`, `entities` are BSD-2-Clause and `dom-serializer` is MIT.
- **Use:** only on the server, in `api/nasa-article.ts`.
