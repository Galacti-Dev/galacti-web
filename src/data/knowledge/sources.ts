export interface KnowledgeSource {
  publisher: string;
  title: string;
  url: string;
}

/** Every page below was opened and read when the text was written (22.12.2026). */
export const KNOWLEDGE_SOURCES = {
  'nasa-eclipse-safety': {
    publisher: 'NASA',
    title: 'Eclipse Viewing Safety',
    url: 'https://science.nasa.gov/eclipses/safety/',
  },
  'nasa-places': {
    publisher: 'NASA',
    title: 'How to Find Good Places to Stargaze',
    url: 'https://science.nasa.gov/solar-system/skywatching/how-to-find-good-places-to-stargaze/',
  },
  'nasa-beginners': {
    publisher: 'NASA Night Sky Network',
    title: 'Stargazing for Beginners',
    url: 'https://science.nasa.gov/solar-system/skywatching/night-sky-network/may2024-night-sky-notes/',
  },
  'nasa-binoculars': {
    publisher: 'NASA Night Sky Network',
    title: 'Binoculars: A Great First Telescope',
    url: 'https://science.nasa.gov/solar-system/skywatching/night-sky-network/binoculars-a-great-first-telescope/',
  },
  'nasa-orion': {
    publisher: 'NASA Night Sky Network',
    title: 'Check Your Sky Quality with Orion!',
    url: 'https://science.nasa.gov/solar-system/skywatching/night-sky-network/check-your-sky-quality-with-orion/',
  },
  'nasa-moon-phases': {
    publisher: 'NASA',
    title: 'Moon Phases',
    url: 'https://science.nasa.gov/moon/moon-phases/',
  },
  'nasa-north-star': {
    publisher: 'NASA',
    title: 'What is the North Star and How Do You Find It?',
    url: 'https://science.nasa.gov/solar-system/skywatching/what-is-the-north-star-and-how-do-you-find-it/',
  },
  'nasa-reference-systems': {
    publisher: 'NASA',
    title: 'Basics of Space Flight: Reference Systems',
    url: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter2-2/',
  },
  'nasa-photo-guide': {
    publisher: 'NASA',
    title: 'A Guide to Smartphone Astrophotography (PDF)',
    url: 'https://science.nasa.gov/wp-content/uploads/2023/09/Astrophotography_Guide.pdf',
  },
  'nasa-telescopes': {
    publisher: 'NASA',
    title: 'Telescopes 101',
    url: 'https://science.nasa.gov/universe/telescopes-101/',
  },
  'nasa-hubble-glossary': {
    publisher: 'NASA',
    title: 'Hubble Glossary',
    url: 'https://science.nasa.gov/mission/hubble/multimedia/hubble-glossary/',
  },
  'nasa-twinkle': {
    publisher: 'NASA (APOD)',
    title: 'Why Stars Twinkle',
    url: 'https://science.nasa.gov/image-article/apod-2000-july-25-why-stars-twinkle/',
  },
  'nasa-scintillating': {
    publisher: 'NASA (APOD)',
    title: 'Scintillating',
    url: 'https://science.nasa.gov/image-article/apod-2011-april-28-scintillating/',
  },
  'nasa-lunar-program': {
    publisher: 'NASA/JPL Night Sky Network',
    title: 'Lunar Observing Program (PDF)',
    url: 'https://nightsky.jpl.nasa.gov/documents/428/Lunar_Observing_Program_Presentation.pdf',
  },
  'nasa-meteors': {
    publisher: 'NASA',
    title: 'Meteors and Meteorites: Facts',
    url: 'https://science.nasa.gov/solar-system/meteors-meteorites/facts/',
  },
  'nasa-perseids': {
    publisher: 'NASA',
    title: 'Perseids',
    url: 'https://science.nasa.gov/solar-system/meteors-meteorites/perseids/',
  },
  'nasa-sun': {
    publisher: 'NASA',
    title: 'Sun: Facts',
    url: 'https://science.nasa.gov/sun/facts/',
  },
  'nasa-messier': {
    publisher: 'NASA',
    title: "Hubble's Messier Catalog",
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/',
  },
  'nasa-caldwell': {
    publisher: 'NASA',
    title: "Hubble's Caldwell Catalog",
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/',
  },
  'nasa-m31': {
    publisher: 'NASA',
    title: 'Messier 31',
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/',
  },
  'nasa-m42': {
    publisher: 'NASA',
    title: 'Messier 42',
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-42/',
  },
  'nasa-m45': {
    publisher: 'NASA',
    title: 'Messier 45',
    url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-45/',
  },
  'aas-eye-safety': {
    publisher: 'American Astronomical Society',
    title: 'How to View a Solar Eclipse Safely',
    url: 'https://eclipse.aas.org/eye-safety',
  },
  'aas-optics': {
    publisher: 'American Astronomical Society',
    title: 'Solar Filters for Optics',
    url: 'https://eclipse.aas.org/eye-safety/optics-filters',
  },
  'aas-suppliers': {
    publisher: 'American Astronomical Society',
    title: 'Suppliers of Safe Solar Viewers & Filters',
    url: 'https://eclipse.aas.org/eye-safety/viewers-filters',
  },
  'aas-projection': {
    publisher: 'American Astronomical Society',
    title: 'Pinhole & Optical Projection',
    url: 'https://eclipse.aas.org/eye-safety/projection',
  },
  'usno-glossary': {
    publisher: 'U.S. Naval Observatory',
    title: 'Glossary, Astronomical Applications Department',
    url: 'https://aa.usno.navy.mil/faq/asa_glossary',
  },
  'usno-twilight': {
    publisher: 'U.S. Naval Observatory',
    title: 'Rise, Set, and Twilight Definitions',
    url: 'https://aa.usno.navy.mil/faq/RST_defs',
  },
  'usno-moon-phases': {
    publisher: 'U.S. Naval Observatory',
    title: 'Phases of the Moon and Percent of the Moon Illuminated',
    url: 'https://aa.usno.navy.mil/faq/moon_phases',
  },
  'nps-stargazing': {
    publisher: 'U.S. National Park Service',
    title: 'Stargazing 101',
    url: 'https://www.nps.gov/articles/000/idkt_stargazing.htm',
  },
  'nps-metrics': {
    publisher: 'U.S. National Park Service',
    title: 'Metrics Guide to Night Skies Report',
    url: 'https://www.nps.gov/subjects/nightskies/NSQmetrics.html',
  },
  'eso-adaptive-optics': {
    publisher: 'ESO',
    title: 'Adaptive Optics',
    url: 'https://www.eso.org/public/teles-instr/technology/adaptive_optics/',
  },
  'esa-wordbank': {
    publisher: 'ESA/Hubble',
    title: 'Word Bank',
    url: 'https://esahubble.org/wordbank/',
  },
  'noirlab-constellations': {
    publisher: 'NOIRLab',
    title: 'The 88 Constellations',
    url: 'https://noirlab.edu/public/education/constellations/',
  },
  'planetary-telescope': {
    publisher: 'The Planetary Society',
    title: 'How to pick the best beginner telescope',
    url: 'https://www.planetary.org/articles/how-to-pick-the-perfect-beginner-telescope',
  },
  'planetary-photo': {
    publisher: 'The Planetary Society',
    title: 'Night Sky Photography for Beginners',
    url: 'https://www.planetary.org/articles/night-sky-photography-for-beginners',
  },
  'noaa-kp': {
    publisher: 'NOAA SWPC',
    title: 'Planetary K-index',
    url: 'https://www.spaceweather.gov/products/planetary-k-index',
  },
  'noaa-aurora': {
    publisher: 'NOAA SWPC',
    title: 'Aurora',
    url: 'https://www.spaceweather.gov/phenomena/aurora',
  },
  /** The app's own calculator: no open page confirming the NPF formula could be read. */
  'galacti-exposure': {
    publisher: 'Galacti',
    title: 'Kalkulator ekspozycji',
    url: '/narzedzia?tool=exposure',
  },
} as const satisfies Record<string, KnowledgeSource>;

export type SourceId = keyof typeof KNOWLEDGE_SOURCES;
