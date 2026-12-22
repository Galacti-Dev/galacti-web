# Third-Party Notices

This project includes star and constellation data generated from **`d3-celestial`** (a `devDependency` processed offline by `scripts/build-stars.mjs`) and NGC/IC data generated from **OpenNGC** (`scripts/build-ngc.mjs`).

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
