import {
  ApsisKind,
  Body,
  EclipseKind,
  Equator,
  GeoVector,
  Horizon,
  Illumination,
  NextLocalSolarEclipse,
  NextLunarApsis,
  NextLunarEclipse,
  NextMoonQuarter,
  Observer,
  SearchLocalSolarEclipse,
  SearchLunarApsis,
  SearchLunarEclipse,
  SearchMaxElongation,
  SearchMoonQuarter,
  SearchRelativeLongitude,
  Seasons,
} from 'astronomy-engine';
import meteorShowersRaw from '../../data/meteor-showers.json';
import { formatTime } from '../format';

export type AstroEventCategory = 'moon' | 'planets' | 'eclipses' | 'meteors';

export type AstroEventIcon =
  | 'moon-phase'
  | 'moon-apsis'
  | 'season'
  | 'eclipse-lunar'
  | 'eclipse-solar'
  | 'planet'
  | 'conjunction'
  | 'meteor';

export type VisibilityGrade = 'good' | 'fair' | 'poor' | 'info';

export interface MeteorShowerEntry {
  id: string;
  code: string;
  namePl: string;
  activeStart: string; // MM-DD
  activeEnd: string; // MM-DD
  peakDate: string; // MM-DD
  zhr: number;
  parentBody: string;
  radiantRaHours: number;
  radiantDecDeg: number;
  velocityKms: number;
  constellationPl: string;
  verifiedSource: string;
}

export interface AstroEvent {
  id: string;
  category: AstroEventCategory;
  icon: AstroEventIcon;
  titlePl: string;
  date: Date;
  endDate?: Date;
  descriptionPl: string;
  visibilityLabel: string;
  visibilityGrade: VisibilityGrade;
  meta?: string;
  showerId?: string;
}

const METEOR_SHOWERS = meteorShowersRaw as MeteorShowerEntry[];

const PLANET_NAMES_PL: Record<string, string> = {
  Mercury: 'Merkury',
  Venus: 'Wenus',
  Mars: 'Mars',
  Jupiter: 'Jowisz',
  Saturn: 'Saturn',
  Uranus: 'Uran',
  Neptune: 'Neptun',
};

const PLANET_NAMES_GENITIVE_PL: Record<string, string> = {
  Mercury: 'Merkurego',
  Venus: 'Wenus',
  Mars: 'Marsa',
  Jupiter: 'Jowisza',
  Saturn: 'Saturna',
  Uranus: 'Urana',
  Neptune: 'Neptuna',
};

const OUTER_PLANETS: Body[] = [
  Body.Mars,
  Body.Jupiter,
  Body.Saturn,
  Body.Uranus,
  Body.Neptune,
];

const ALL_CONJ_PLANETS: Body[] = [
  Body.Mercury,
  Body.Venus,
  Body.Mars,
  Body.Jupiter,
  Body.Saturn,
  Body.Uranus,
  Body.Neptune,
];

const QUARTER_NAMES_PL: Record<number, string> = {
  0: 'Nów Księżyca',
  1: 'Pierwsza kwadra Księżyca',
  2: 'Pełnia Księżyca',
  3: 'Ostatnia kwadra Księżyca',
};

const QUARTER_DESC_PL: Record<number, string> = {
  0: 'Księżyc niewidoczny — idealna noc bez poświaty do obserwacji obiektów głębokiego nieba.',
  1: 'Oświetlona prawa połowa tarczy; Księżyc widoczny wieczorem i w pierwszej połowie nocy.',
  2: 'Tarcza oświetlona w 100%; Księżyc świeci przez całą noc, utrudniając obserwacje słabych DSO.',
  3: 'Oświetlona lewa połowa tarczy; ciemne niebo wieczorem, Księżyc wschodzi po północy.',
};

const ECLIPSE_KIND_PL: Record<EclipseKind, string> = {
  [EclipseKind.Penumbral]: 'półcieniowe',
  [EclipseKind.Partial]: 'częściowe',
  [EclipseKind.Annular]: 'obrączkowe',
  [EclipseKind.Total]: 'całkowite',
};

function geocentricAngleDeg(a: Body, b: Body, date: Date): number {
  const va = GeoVector(a, date, true);
  const vb = GeoVector(b, date, true);
  const dot = va.x * vb.x + va.y * vb.y + va.z * vb.z;
  const na = Math.hypot(va.x, va.y, va.z);
  const nb = Math.hypot(vb.x, vb.y, vb.z);
  if (na === 0 || nb === 0) return 180;
  const cosAngle = Math.max(-1, Math.min(1, dot / (na * nb)));
  return Math.acos(cosAngle) * (180 / Math.PI);
}

/**
 * Refines a local minimum of angular separation between two bodies around `centerMs`
 * down to ~1 minute precision using ternary search.
 */
function refineMinimumSeparation(
  a: Body,
  b: Body,
  leftMs: number,
  rightMs: number,
): { time: Date; sepDeg: number } {
  let lo = leftMs;
  let hi = rightMs;
  for (let i = 0; i < 16 && hi - lo > 60_000; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    const s1 = geocentricAngleDeg(a, b, new Date(m1));
    const s2 = geocentricAngleDeg(a, b, new Date(m2));
    if (s1 < s2) hi = m2;
    else lo = m1;
  }
  const mid = new Date((lo + hi) / 2);
  return { time: mid, sepDeg: geocentricAngleDeg(a, b, mid) };
}

/**
 * Checks whether both bodies are above the horizon and the Sun is below -6°
 * either at the event moment or within ±6 hours of it (for close approaches).
 */
function checkPairVisibility(
  a: Body,
  b: Body,
  date: Date,
  observer: Observer,
): { visible: boolean; label: string; grade: VisibilityGrade } {
  const sampleOffsetsH = [0, -2, 2, -4, 4, -6, 6];
  for (const offsetH of sampleOffsetsH) {
    const t = new Date(date.getTime() + offsetH * 3600_000);
    const sunEq = Equator(Body.Sun, t, observer, true, true);
    const sunAlt = Horizon(t, observer, sunEq.ra, sunEq.dec, 'normal').altitude;
    if (sunAlt >= -6) continue;

    const eqA = Equator(a, t, observer, true, true);
    const eqB = Equator(b, t, observer, true, true);
    const altA = Horizon(t, observer, eqA.ra, eqA.dec, 'normal').altitude;
    const altB = Horizon(t, observer, eqB.ra, eqB.dec, 'normal').altitude;
    if (altA > 5 && altB > 5) {
      return {
        visible: true,
        label: offsetH === 0 ? 'Widoczne po zmierzchu' : 'Widoczne w nocy',
        grade: 'good',
      };
    }
  }
  return {
    visible: false,
    label: 'Trudne / pod horyzontem',
    grade: 'poor',
  };
}

function getLocalMidnightUtc(date: Date, timeZone: string): Date {
  // Approximate local midnight for the date's evening in `timeZone`
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
      timeZone,
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const offsetMs = (24 - (hour % 24)) * 3600_000;
    return new Date(date.getTime() + offsetMs);
  } catch {
    return date;
  }
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 3600_000);
}

/**
 * Classifies local solar eclipse visibility.
 * If obscuration < 1% or the Sun is at/below the horizon at peak, returns
 * "Niewidoczne z Twojej lokalizacji" without any percentage.
 */
export function describeSolarEclipseVisibility(
  obscuration: number,
  peakAltitudeDeg: number,
): {
  visible: boolean;
  visibilityLabel: string;
  descriptionPl: string;
  visibilityGrade: VisibilityGrade;
} {
  const rawObscPct = obscuration * 100;
  const obscPct = Math.round(rawObscPct);
  const visible = rawObscPct >= 1 && peakAltitudeDeg > 0;
  if (!visible) {
    return {
      visible: false,
      visibilityLabel: 'Niewidoczne z Twojej lokalizacji',
      descriptionPl:
        'Niewidoczne z Twojej lokalizacji (Słońce pod horyzontem lub brak istotnego zakrycia).',
      visibilityGrade: 'poor',
    };
  }
  return {
    visible: true,
    visibilityLabel: `Zakrycie ${obscPct}%`,
    descriptionPl: `Lokalne zakrycie tarczy Słońca ok. ${obscPct}% (wys. ${Math.round(peakAltitudeDeg)}°). Użyj certyfikowanego filtra słonecznego.`,
    visibilityGrade: obscPct >= 50 ? 'good' : 'fair',
  };
}

/**
 * Computes all astronomical calendar events over the next `months` (default 12)
 * locally via `astronomy-engine` and the static IMO meteor shower table.
 */
export function computeAstronomicalCalendar(
  startDate: Date,
  lat: number,
  lon: number,
  timeZone = 'Europe/Warsaw',
  months = 12,
): AstroEvent[] {
  const observer = new Observer(lat, lon, 0);
  const startMs = startDate.getTime();
  const endDate = new Date(startDate.getTime());
  endDate.setMonth(endDate.getMonth() + months);
  const endMs = endDate.getTime();

  const events: AstroEvent[] = [];

  // 1a. Lunar quarters (phases)
  let quarter = SearchMoonQuarter(startDate);
  for (let i = 0; i < 65; i++) {
    const d = quarter.time.date;
    if (d.getTime() > endMs) break;
    if (d.getTime() >= startMs) {
      const q = quarter.quarter;
      events.push({
        id: `moon-q-${q}-${d.toISOString().slice(0, 10)}`,
        category: 'moon',
        icon: 'moon-phase',
        titlePl: QUARTER_NAMES_PL[q] ?? 'Faza Księżyca',
        date: d,
        descriptionPl: QUARTER_DESC_PL[q] ?? 'Kluczowa faza księżycowego cyklu synodycznego.',
        visibilityLabel: q === 0 ? 'Idealne ciemne niebo' : q === 2 ? 'Jasne niebo całą noc' : 'Część nocy bez Księżyca',
        visibilityGrade: q === 0 ? 'good' : q === 2 ? 'poor' : 'fair',
      });
    }
    quarter = NextMoonQuarter(quarter);
  }

  // 1b. Lunar apsides (perigee / apogee)
  let apsis = SearchLunarApsis(startDate);
  for (let i = 0; i < 40; i++) {
    const d = apsis.time.date;
    if (d.getTime() > endMs) break;
    if (d.getTime() >= startMs) {
      const isPerigee = apsis.kind === ApsisKind.Pericenter;
      const distKm = Math.round(apsis.dist_km).toLocaleString('pl-PL');
      events.push({
        id: `moon-apsis-${isPerigee ? 'p' : 'a'}-${d.toISOString().slice(0, 10)}`,
        category: 'moon',
        icon: 'moon-apsis',
        titlePl: isPerigee ? 'Perygeum Księżyca' : 'Apogeum Księżyca',
        date: d,
        descriptionPl: isPerigee
          ? `Księżyc najbliżej Ziemi (${distKm} km) — największa średnica kątowa tarczy.`
          : `Księżyc najdalej od Ziemi (${distKm} km) — najmniejsza średnica kątowa tarczy.`,
        visibilityLabel: `${distKm} km`,
        visibilityGrade: 'info',
      });
    }
    apsis = NextLunarApsis(apsis);
  }

  // 2. Equinoxes & solstices
  const startYear = startDate.getUTCFullYear();
  const endYear = endDate.getUTCFullYear();
  for (let y = startYear; y <= endYear; y++) {
    const s = Seasons(y);
    const items: Array<{ key: string; title: string; desc: string; date: Date }> = [
      {
        key: 'mar',
        title: 'Równonoc wiosenna',
        desc: 'Początek astronomicznej wiosny na półkuli północnej — dzień i noc trwają po ok. 12 godzin.',
        date: s.mar_equinox.date,
      },
      {
        key: 'jun',
        title: 'Przesilenie letnie',
        desc: 'Najdłuższy dzień i najkrótsza noc roku na półkuli północnej.',
        date: s.jun_solstice.date,
      },
      {
        key: 'sep',
        title: 'Równonoc jesienna',
        desc: 'Początek astronomicznej jesieni — noce zaczynają być dłuższe od dni.',
        date: s.sep_equinox.date,
      },
      {
        key: 'dec',
        title: 'Przesilenie zimowe',
        desc: 'Najdłuższa noc astronomiczna w roku — maksimum czasu na obserwacje.',
        date: s.dec_solstice.date,
      },
    ];
    for (const item of items) {
      if (item.date.getTime() >= startMs && item.date.getTime() <= endMs) {
        events.push({
          id: `season-${y}-${item.key}`,
          category: 'moon',
          icon: 'season',
          titlePl: item.title,
          date: item.date,
          descriptionPl: item.desc,
          visibilityLabel: 'Zjawisko astronomiczne',
          visibilityGrade: 'info',
        });
      }
    }
  }

  // 3a. Lunar eclipses
  let le = SearchLunarEclipse(startDate);
  for (let i = 0; i < 8; i++) {
    const peak = le.peak.date;
    if (peak.getTime() > endMs) break;
    if (peak.getTime() >= startMs) {
      const moonEq = Equator(Body.Moon, peak, observer, true, true);
      const moonAlt = Horizon(peak, observer, moonEq.ra, moonEq.dec, 'normal').altitude;
      const aboveHorizon = moonAlt > 0;
      const kindPl = ECLIPSE_KIND_PL[le.kind] ?? 'częściowe';
      const obscPct = Math.round(le.obscuration * 100);
      events.push({
        id: `eclipse-lunar-${peak.toISOString().slice(0, 10)}`,
        category: 'eclipses',
        icon: 'eclipse-lunar',
        titlePl: `Zaćmienie Księżyca (${kindPl})`,
        date: peak,
        descriptionPl: aboveHorizon
          ? `Maksimum przy Księżycu ${Math.round(moonAlt)}° nad horyzontem (zakrycie ok. ${obscPct}%).`
          : `Maksimum przypada pod horyzontem (${Math.round(moonAlt)}°) — niewidoczne z tej lokalizacji.`,
        visibilityLabel: aboveHorizon ? `Widoczne (${Math.round(moonAlt)}°)` : 'Pod horyzontem',
        visibilityGrade: aboveHorizon ? 'good' : 'poor',
        meta: obscPct > 0 ? `Zakrycie: ${obscPct}%` : undefined,
      });
    }
    le = NextLunarEclipse(le.peak);
  }

  // 3b. Local solar eclipses
  let se = SearchLocalSolarEclipse(startDate, observer);
  for (let i = 0; i < 6; i++) {
    const peak = se.peak.time.date;
    if (peak.getTime() > endMs) break;
    if (peak.getTime() >= startMs) {
      const kindPl = ECLIPSE_KIND_PL[se.kind] ?? 'częściowe';
      const vis = describeSolarEclipseVisibility(se.obscuration ?? 0, se.peak.altitude);
      const contacts: string[] = [];
      if (vis.visible) {
        if (se.partial_begin) contacts.push(`P1 ${formatTime(se.partial_begin.time.date, timeZone)}`);
        contacts.push(`Maks. ${formatTime(peak, timeZone)}`);
        if (se.partial_end) contacts.push(`P2 ${formatTime(se.partial_end.time.date, timeZone)}`);
      }
      events.push({
        id: `eclipse-solar-${peak.toISOString().slice(0, 10)}`,
        category: 'eclipses',
        icon: 'eclipse-solar',
        titlePl: vis.visible ? `Zaćmienie Słońca (${kindPl})` : 'Zaćmienie Słońca',
        date: peak,
        descriptionPl: vis.descriptionPl,
        visibilityLabel: vis.visibilityLabel,
        visibilityGrade: vis.visibilityGrade,
        meta: vis.visible && contacts.length > 0 ? contacts.join(' • ') : undefined,
      });
    }
    se = NextLocalSolarEclipse(se.peak.time, observer);
  }

  // 4a. Planetary oppositions & solar conjunctions (outer planets)
  for (const body of OUTER_PLANETS) {
    const name = String(body);
    const nameGen = PLANET_NAMES_GENITIVE_PL[name] ?? name;
    const opp = SearchRelativeLongitude(body, 0, startDate);
    if (opp.date.getTime() >= startMs && opp.date.getTime() <= endMs) {
      const illum = Illumination(body, opp);
      events.push({
        id: `opp-${name.toLowerCase()}-${opp.date.toISOString().slice(0, 10)}`,
        category: 'planets',
        icon: 'planet',
        titlePl: `Opozycja ${nameGen}`,
        date: opp.date,
        descriptionPl: `Najlepszy czas w roku na obserwacje ${nameGen} (ok. ${illum.mag.toFixed(1)} mag, widoczny całą noc).`,
        visibilityLabel: `Bardzo dobre (${illum.mag.toFixed(1)} mag)`,
        visibilityGrade: 'good',
      });
    }
    const conj = SearchRelativeLongitude(body, 180, startDate);
    if (conj.date.getTime() >= startMs && conj.date.getTime() <= endMs) {
      events.push({
        id: `conj-sun-${name.toLowerCase()}-${conj.date.toISOString().slice(0, 10)}`,
        category: 'planets',
        icon: 'planet',
        titlePl: `Koniunkcja ${nameGen} ze Słońcem`,
        date: conj.date,
        descriptionPl: `${PLANET_NAMES_PL[name] ?? name} ginie w blasku Słońca — okres niewidoczności planety.`,
        visibilityLabel: 'Niewidoczna',
        visibilityGrade: 'poor',
      });
    }
  }

  // 4b. Greatest elongations of Mercury & Venus
  for (const body of [Body.Mercury, Body.Venus]) {
    const name = String(body);
    const nameGen = PLANET_NAMES_GENITIVE_PL[name] ?? name;
    let cursor = startDate;
    for (let i = 0; i < 8; i++) {
      const elong = SearchMaxElongation(body, cursor);
      const d = elong.time.date;
      if (d.getTime() > endMs) break;
      if (d.getTime() >= startMs) {
        const isEvening = elong.visibility === 'evening';
        events.push({
          id: `elong-${name.toLowerCase()}-${d.toISOString().slice(0, 10)}`,
          category: 'planets',
          icon: 'planet',
          titlePl: `Maks. elongacja ${isEvening ? 'wschodnia' : 'zachodnia'} ${nameGen}`,
          date: d,
          descriptionPl: `${PLANET_NAMES_PL[name] ?? name} oddala się na ${elong.elongation.toFixed(1)}° od Słońca — dobra widoczność ${isEvening ? 'wieczorem' : 'przed świtem'}.`,
          visibilityLabel: `${isEvening ? 'Wieczorem' : 'O świcie'} (${elong.elongation.toFixed(0)}°)`,
          visibilityGrade: 'good',
        });
      }
      cursor = addDays(d, 20);
    }
  }

  // 5. Close approaches: precompute unit vectors (aberration=false for fast scan, true on refine)
  // 5a. Moon-planet (< 3°): scan every 3 hours (~2920 steps) -> refine to 1 min
  const moonStepMs = 3 * 3600_000;
  const moonSteps = Math.floor((endMs - startMs) / moonStepMs) + 1;
  const moonVecs: Array<[number, number, number]> = new Array(moonSteps);
  const planetVecsForMoon: Record<string, Array<[number, number, number]>> = {};
  for (const planet of ALL_CONJ_PLANETS) {
    planetVecsForMoon[String(planet)] = new Array(moonSteps);
  }
  for (let s = 0; s < moonSteps; s++) {
    const dt = new Date(startMs + s * moonStepMs);
    const vm = GeoVector(Body.Moon, dt, false);
    const nm = Math.hypot(vm.x, vm.y, vm.z) || 1;
    moonVecs[s] = [vm.x / nm, vm.y / nm, vm.z / nm];
    for (const planet of ALL_CONJ_PLANETS) {
      const vp = GeoVector(planet, dt, false);
      const np = Math.hypot(vp.x, vp.y, vp.z) || 1;
      planetVecsForMoon[String(planet)][s] = [vp.x / np, vp.y / np, vp.z / np];
    }
  }
  const vecAngleDeg = (u: [number, number, number], v: [number, number, number]) => {
    const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    return Math.acos(Math.max(-1, Math.min(1, dot))) * (180 / Math.PI);
  };

  for (const planet of ALL_CONJ_PLANETS) {
    const key = String(planet);
    const pName = PLANET_NAMES_GENITIVE_PL[key] ?? key;
    const pArr = planetVecsForMoon[key];
    for (let s = 1; s < moonSteps - 1; s++) {
      const curr = vecAngleDeg(moonVecs[s], pArr[s]);
      if (curr >= 4.2) continue;
      const prev = vecAngleDeg(moonVecs[s - 1], pArr[s - 1]);
      const next = vecAngleDeg(moonVecs[s + 1], pArr[s + 1]);
      if (curr <= prev && curr <= next) {
        const min = refineMinimumSeparation(
          Body.Moon,
          planet,
          startMs + (s - 1) * moonStepMs,
          startMs + (s + 1) * moonStepMs,
        );
        if (min.sepDeg < 3 && min.time.getTime() >= startMs && min.time.getTime() <= endMs) {
          const vis = checkPairVisibility(Body.Moon, planet, min.time, observer);
          events.push({
            id: `app-moon-${key.toLowerCase()}-${min.time.toISOString().slice(0, 10)}`,
            category: 'planets',
            icon: 'conjunction',
            titlePl: `Zbliżenie Księżyca i ${pName}`,
            date: min.time,
            descriptionPl: `Separacja kątowa wyniesie ${min.sepDeg.toFixed(1)}° — świetny cel dla lornetki i szerokich kadrów.`,
            visibilityLabel: vis.label,
            visibilityGrade: vis.grade,
            meta: `Separacja: ${min.sepDeg.toFixed(1)}°`,
          });
        }
      }
    }
  }

  // 5b. Planet-planet (< 2°): reuse every 2nd sample from moon scan (= every 6h)
  const planetStepMs = moonStepMs * 2;
  const planetSteps = Math.floor((moonSteps - 1) / 2) + 1;
  for (let i = 0; i < ALL_CONJ_PLANETS.length; i++) {
    for (let j = i + 1; j < ALL_CONJ_PLANETS.length; j++) {
      const a = ALL_CONJ_PLANETS[i];
      const b = ALL_CONJ_PLANETS[j];
      const keyA = String(a);
      const keyB = String(b);
      const arrA = planetVecsForMoon[keyA];
      const arrB = planetVecsForMoon[keyB];
      const nameA = PLANET_NAMES_GENITIVE_PL[keyA] ?? keyA;
      const nameB = PLANET_NAMES_GENITIVE_PL[keyB] ?? keyB;
      for (let ps = 1; ps < planetSteps - 1; ps++) {
        const s = ps * 2;
        const curr = vecAngleDeg(arrA[s], arrB[s]);
        if (curr >= 2.8) continue;
        const prev = vecAngleDeg(arrA[s - 2], arrB[s - 2]);
        const next = vecAngleDeg(arrA[s + 2], arrB[s + 2]);
        if (curr <= prev && curr <= next) {
          const min = refineMinimumSeparation(
            a,
            b,
            startMs + (ps - 1) * planetStepMs,
            startMs + (ps + 1) * planetStepMs,
          );
          if (min.sepDeg < 2 && min.time.getTime() >= startMs && min.time.getTime() <= endMs) {
            const vis = checkPairVisibility(a, b, min.time, observer);
            events.push({
              id: `app-${keyA.toLowerCase()}-${keyB.toLowerCase()}-${min.time.toISOString().slice(0, 10)}`,
              category: 'planets',
              icon: 'conjunction',
              titlePl: `Zbliżenie ${nameA} i ${nameB}`,
              date: min.time,
              descriptionPl: `Planety znajdą się w odległości kątowej ${min.sepDeg.toFixed(1)}° na niebie.`,
              visibilityLabel: vis.label,
              visibilityGrade: vis.grade,
              meta: `Separacja: ${min.sepDeg.toFixed(1)}°`,
            });
          }
        }
      }
    }
  }

  // 6. Meteor showers from static IMO table
  for (const shower of METEOR_SHOWERS) {
    const [pMonth, pDay] = shower.peakDate.split('-').map(Number);
    for (let y = startYear; y <= endYear; y++) {
      const peakUtc = new Date(Date.UTC(y, pMonth - 1, pDay, 22, 0, 0));
      if (peakUtc.getTime() < startMs || peakUtc.getTime() > endMs) continue;

      const moonPct = Math.round(Illumination(Body.Moon, peakUtc).phase_fraction * 100);
      const localMid = getLocalMidnightUtc(peakUtc, timeZone);
      const radAlt = Math.round(
        Horizon(localMid, observer, shower.radiantRaHours, shower.radiantDecDeg, 'normal').altitude,
      );

      let grade: VisibilityGrade;
      let visLabel: string;
      if (moonPct < 25) {
        grade = 'good';
        visLabel = `Dobre (Księżyc ${moonPct}%)`;
      } else if (moonPct <= 60) {
        grade = 'fair';
        visLabel = `Średnie (Księżyc ${moonPct}%)`;
      } else {
        grade = 'poor';
        visLabel = `Słabe (Księżyc ${moonPct}%)`;
      }

      const fmtPlDayMonth = (mmdd: string) => {
        const [mm, dd] = mmdd.split('-');
        return `${dd}.${mm}`;
      };

      events.push({
        id: `meteor-${shower.id}-${y}`,
        category: 'meteors',
        icon: 'meteor',
        titlePl: `Maksimum: ${shower.namePl}`,
        date: peakUtc,
        descriptionPl: `Aktywność ${fmtPlDayMonth(shower.activeStart)}–${fmtPlDayMonth(shower.activeEnd)}, ZHR ~${shower.zhr}/h, ciało macierzyste: ${shower.parentBody}.`,
        visibilityLabel: visLabel,
        visibilityGrade: grade,
        meta: `Radiant o północy: ${radAlt}° (${shower.constellationPl}) • ${shower.velocityKms} km/s`,
        showerId: shower.id,
      });
    }
  }

  return events.sort((a, b) => a.date.getTime() - b.date.getTime());
}
