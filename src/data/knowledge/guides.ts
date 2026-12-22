import type { SourceId } from './sources';

export type GuideAction = 'open-location' | 'toggle-red-light';

export type GuideLink =
  | { label: string; hint: string; to: string }
  | { label: string; hint: string; action: GuideAction };

export interface GuideSection {
  heading: string;
  /** Text may hold internal links written as `[label](/path)`. */
  paragraphs?: string[];
  list?: string[];
}

export interface Guide {
  slug: string;
  title: string;
  summary: string;
  warning?: { title: string; points: string[] };
  keyPoints: string[];
  sections: GuideSection[];
  links: GuideLink[];
  sources: SourceId[];
}

/** Texts state only what the listed sources (or the app's own code) confirm. */
export const GUIDES: Guide[] = [
  {
    slug: 'pierwsza-noc',
    title: 'Pierwsza noc pod niebem',
    summary: 'Kiedy wyjść, gdzie stanąć, co zabrać i na co popatrzeć najpierw.',
    keyPoints: [
      'Nie potrzebujesz sprzętu. Zacznij gołym okiem.',
      'Wybierz noc bez chmur i bez jasnego Księżyca.',
      'Daj oczom około 30 minut ciemności.',
    ],
    sections: [
      {
        heading: 'Wybierz noc',
        paragraphs: [
          'Najpierw sprawdź chmury, potem Księżyc. Przez mniej więcej tydzień przed pełnią i tydzień po niej Księżyc mocno rozjaśnia niebo i gasi słabe gwiazdy. Najciemniej jest w okolicy [nowiu](/wiedza/slowniczek#now).',
          'Na ekranie [Dzisiaj](/) zobaczysz, kiedy zaczyna się noc astronomiczna, jaka jest faza Księżyca i ile jest chmur.',
        ],
      },
      {
        heading: 'Wybierz miejsce',
        list: [
          'Odjedź od miejskich świateł. Pomaga też grzbiet górski między Tobą a miastem.',
          'Szukaj otwartego widoku, zwłaszcza w stronę, w którą chcesz patrzeć.',
          'Obejrzyj miejsce za dnia. Korzenie, kamienie i skarpy po ciemku są groźne.',
          'Stań z dala od drogi i tylko tam, gdzie wolno przebywać nocą.',
        ],
      },
      {
        heading: 'Co zabrać',
        list: [
          'Dodatkową ciepłą warstwę i coś ciepłego do picia.',
          'Latarkę z czerwonym światłem. Białą możesz zakryć czerwoną folią.',
          'Koc lub leżak, żeby patrzeć w górę bez bólu karku.',
        ],
      },
      {
        heading: 'Na co popatrzeć najpierw',
        paragraphs: [
          'Zacznij od Księżyca i najjaśniejszych planet, bo widać je nawet z miasta. Potem spróbuj rozpoznać kształty kilku gwiazdozbiorów z [mapą nieba](/narzedzia?tool=skymap).',
          'Zimą poszukaj [Plejad](/katalogi/M45), jasnej gromady gwiazd widocznej gołym okiem. Najlepszy czas na nie to grudzień. W styczniu dobrze widać [Wielką Mgławicę w Orionie](/katalogi/M42), tuż pod pasem Oriona.',
        ],
      },
    ],
    links: [
      { label: 'Dzisiaj', hint: 'Noc astronomiczna, Księżyc i chmury', to: '/' },
      { label: 'Mapa nieba', hint: 'Co jest teraz nad Tobą', to: '/narzedzia?tool=skymap' },
      {
        label: 'Adaptacja wzroku do ciemności',
        hint: 'Dlaczego warto poczekać pół godziny',
        to: '/wiedza/adaptacja-wzroku',
      },
    ],
    sources: [
      'nasa-places',
      'nasa-beginners',
      'nps-stargazing',
      'nasa-perseids',
      'nasa-m45',
      'nasa-m42',
    ],
  },
  {
    slug: 'lornetka-czy-teleskop',
    title: 'Lornetka czy teleskop',
    summary: 'Od czego zacząć, co znaczą liczby na sprzęcie i czego się spodziewać.',
    keyPoints: [
      'Na początek dobra lornetka, od 7×35 do 10×50.',
      'W teleskopie ważniejsza jest apertura niż powiększenie.',
      'Najlepszy sprzęt to ten, który chce Ci się wynieść na dwór.',
    ],
    sections: [
      {
        heading: 'Zacznij od lornetki',
        paragraphs: [
          'Lornetka jest prosta w użyciu, lekka i pokazuje duży kawałek nieba. Przyda się też później, do odnajdywania obiektów przed skierowaniem na nie teleskopu.',
          'Pierwsza liczba to powiększenie, druga to średnica obiektywu w milimetrach. Lornetka 10×50 powiększa 10 razy i ma obiektywy 50 mm. Mocniejsze są cięższe, mają zwykle węższe pole widzenia i trudno je utrzymać bez statywu.',
          'Co zobaczysz w lornetce:',
        ],
        list: [
          'Księżyc: kratery o średnicy od około 10 km.',
          'Duże gromady gwiazd, np. [Plejady](/katalogi/M45).',
          'Pod ciemnym niebem [Galaktyka Andromedy](/katalogi/M31) i [Wielka Mgławica w Orionie](/katalogi/M42).',
          'Z wprawą księżyce Jowisza. Pierścieni Saturna raczej nie zobaczysz.',
        ],
      },
      {
        heading: 'Kiedy teleskop',
        paragraphs: [
          'Najważniejsza jest [apertura](/wiedza/slowniczek#apertura), czyli średnica głównego lustra lub soczewki. Im większa, tym więcej światła zbiera teleskop, więc pokaże słabsze obiekty i więcej szczegółów.',
          'Apertura 4–5 cali (około 10–13 cm) to dobry początek na Księżyc, planety i księżyce Jowisza. Do słabych galaktyk i mgławic przyda się większa. Pomyśl jednak, czy będzie Ci się chciało taki teleskop nosić i wozić.',
        ],
      },
      {
        heading: 'Powiększenie to nie wszystko',
        paragraphs: [
          'Powiększenie obliczysz, dzieląc ogniskową teleskopu przez ogniskową okularu. Teleskop 1200 mm z okularem 25 mm powiększa 48 razy.',
          'Duże powiększenie w małym teleskopie powiększa tylko rozmyty obraz. W sprzęcie dla początkujących powyżej 200 razy niewiele już zyskasz, bo ogranicza Cię także [atmosfera](/wiedza/seeing-i-przejrzystosc).',
        ],
      },
      {
        heading: 'Rodzaje teleskopów i montaży',
        list: [
          '[Refraktor](/wiedza/slowniczek#refraktor) ma soczewki i wymaga mało obsługi, ale duże modele są drogie.',
          '[Reflektor](/wiedza/slowniczek#reflektor) ma lustra i zwykle daje większą aperturę za te same pieniądze. Lustra trzeba czasem wyregulować i oczyścić.',
          '[Montaż azymutalny](/wiedza/slowniczek#montaz-azymutalny) rusza się w górę, w dół i na boki. Na początek jest najprostszy.',
          '[Montaż paralaktyczny](/wiedza/slowniczek#montaz-paralaktyczny) ułatwia śledzenie obiektów, ale wymaga ustawienia na Gwiazdę Polarną.',
        ],
      },
    ],
    links: [
      {
        label: 'Planer sesji',
        hint: 'Dobierze cele do lornetki lub teleskopu',
        to: '/narzedzia?tool=planner',
      },
      { label: 'Plejady (M45)', hint: 'Dobry pierwszy cel dla lornetki', to: '/katalogi/M45' },
      { label: 'Galaktyka Andromedy (M31)', hint: 'Cel pod ciemne niebo', to: '/katalogi/M31' },
    ],
    sources: ['nasa-binoculars', 'planetary-telescope', 'nasa-telescopes'],
  },
  {
    slug: 'adaptacja-wzroku',
    title: 'Adaptacja wzroku do ciemności',
    summary: 'Dlaczego po wyjściu z domu prawie nic nie widać i jak to zmienić.',
    keyPoints: [
      'Oczy potrzebują około 20–30 minut, czasem dłużej.',
      'Jedno spojrzenie w jasne światło psuje efekt.',
      'Używaj czerwonego, bardzo słabego światła.',
    ],
    sections: [
      {
        heading: 'Ile to trwa',
        paragraphs: [
          'Amerykańska Służba Parków Narodowych podaje 20–30 minut. NASA pisze o około 30 minutach, a w innym poradniku o pół godziny lub więcej. Najprościej zaplanować pół godziny i nie zniechęcać się po pierwszych pięciu minutach.',
          'Zanim oczy się przyzwyczają, uważaj na nogi. Najłatwiej się potknąć tuż po przyjeździe i po zgaszeniu światła.',
        ],
      },
      {
        heading: 'Co psuje adaptację',
        list: [
          'Ekran telefonu.',
          'Reflektory samochodu.',
          'Biała latarka, także ta w ręku osoby obok.',
        ],
      },
      {
        heading: 'Dlaczego czerwone światło',
        paragraphs: [
          'Czerwone światło najmniej zakłóca widzenie w ciemności. Liczy się też jasność: ustaw najsłabsze światło, przy którym jeszcze widzisz mapę.',
          'Galacti ma tryb nocny, w którym cały ekran jest czerwony. Włączysz go ikoną oka u góry ekranu. Zmniejsz też jasność ekranu w telefonie.',
        ],
      },
    ],
    links: [
      {
        label: 'Przełącz tryb nocny',
        hint: 'Czerwony ekran, tak jak ikona oka u góry',
        action: 'toggle-red-light',
      },
      { label: 'Mapa nieba', hint: 'Działa też w trybie nocnym', to: '/narzedzia?tool=skymap' },
    ],
    sources: ['nps-stargazing', 'nasa-beginners', 'nasa-places'],
  },
  {
    slug: 'skala-bortlea',
    title: "Skala Bortle'a i ciemne niebo",
    summary: 'Jak ocenić swoje niebo i jak znaleźć ciemniejsze miejsce.',
    keyPoints: [
      'Klasa 1 to niebo najciemniejsze, klasa 9 to centrum dużego miasta.',
      'Klasa 3 lub 4 wystarcza na bardzo udany wieczór.',
      'Liczy się też kierunek: jedna strona nieba bywa dużo ciemniejsza.',
    ],
    sections: [
      {
        heading: 'Co mówi skala',
        paragraphs: [
          "Skala Bortle'a ma dziewięć klas i opisuje, jak bardzo niebo jest rozjaśnione sztucznym światłem. Nowy Jork ma klasę 9, a park Cherry Springs w Pensylwanii klasę 2.",
          'W klasie 9 widać tylko najjaśniejsze gwiazdy i planety. Pod naturalnie ciemnym niebem gołym okiem widać średnio około 4000 gwiazd.',
        ],
      },
      {
        heading: 'SQM, czyli pomiar zamiast oceny',
        paragraphs: [
          'Miernik SQM podaje jasność nieba w magnitudo na sekundę kątową do kwadratu. Tu większa liczba oznacza ciemniejsze niebo. Wartość 22 uznaje się za niebo nieskażone, a poniżej 20 niebo jest już wyraźnie rozjaśnione.',
        ],
      },
      {
        heading: 'Jak znaleźć ciemniejsze miejsce',
        list: [
          'NASA radzi odjechać co najmniej 20–30 mil (około 30–50 km) od granic miasta.',
          'Góry pomagają: grzbiet zasłania łunę, a wyżej jest mniej mgły i zamglenia.',
          'Stań tak, żeby miasto mieć za plecami, a nie pod obserwowanym obiektem.',
        ],
      },
      {
        heading: 'Sprawdź swoje niebo',
        paragraphs: [
          'Znajdź najsłabszą gwiazdę, jaką widzisz wysoko nad głową, i odczytaj jej jasność. To Twój [zasięg gwiazdowy](/wiedza/slowniczek#zasieg-gwiazdowy). Przy zasięgu 5 powinna być widoczna Droga Mleczna, przy 3 szukanie słabych obiektów zwykle się nie opłaca.',
          "W Galacti klasę Bortle'a i SQM ustawisz w lokalizacji. Korzysta z niej między innymi planer sesji.",
        ],
      },
    ],
    links: [
      {
        label: 'Ustaw swoją lokalizację',
        hint: "Miejsce, klasa Bortle'a i SQM",
        action: 'open-location',
      },
      {
        label: 'Planer sesji',
        hint: 'Dobiera cele do jasności nieba',
        to: '/narzedzia?tool=planner',
      },
    ],
    sources: ['nasa-places', 'nasa-beginners', 'nps-metrics', 'nasa-orion'],
  },
  {
    slug: 'magnitudo',
    title: 'Jak czytać magnitudo',
    summary: 'Skala jasności, w której mniejsza liczba oznacza jaśniejszy obiekt.',
    keyPoints: [
      'Im mniejsza liczba, tym jaśniej. Najjaśniejsze obiekty mają wartości ujemne.',
      'Różnica 5 magnitudo to dokładnie 100 razy.',
      'Gołym okiem pod bardzo ciemnym niebem widać gwiazdy do około 6 magnitudo.',
    ],
    sections: [
      {
        heading: 'Odwrócona skala',
        paragraphs: [
          'Gwiazda o jasności 1 magnitudo jest 100 razy jaśniejsza od gwiazdy o jasności 6 magnitudo. Jedno magnitudo różnicy to około 2,5 raza.',
        ],
      },
      {
        heading: 'Kilka przykładów',
        list: [
          'Wenus: bywa jaśniejsza niż −4 mag.',
          'Syriusz: −1,46 mag.',
          '[Plejady](/katalogi/M45) jako cała gromada: 1,6 mag.',
          '[Wielka Mgławica w Orionie](/katalogi/M42): 4 mag.',
          'Granica dla gołego oka: około 6 mag, w wyjątkowych warunkach 6,5 mag.',
        ],
      },
      {
        heading: 'Co to zmienia w praktyce',
        paragraphs: [
          'Porównaj jasność obiektu z zasięgiem swojego nieba. Jeśli najsłabsze gwiazdy, jakie widzisz, mają 4 magnitudo, obiektu o jasności 6 gołym okiem nie zobaczysz.',
          'Galacti podaje magnitudo na liście katalogu i na stronie każdego obiektu.',
        ],
      },
      {
        heading: 'Jasność widoma i absolutna',
        paragraphs: [
          'Magnitudo w katalogach to jasność widoma, czyli taka, jaką widać z Ziemi. Słaba gwiazda może być w rzeczywistości bardzo jasna, tylko daleka. Do uczciwego porównania służy [jasność absolutna](/wiedza/slowniczek#jasnosc-absolutna).',
        ],
      },
    ],
    links: [
      { label: 'Katalog obiektów', hint: 'Jasność przy każdym obiekcie', to: '/katalogi' },
      {
        label: 'Mapa nieba',
        hint: 'Po przybliżeniu pokazuje słabsze gwiazdy',
        to: '/narzedzia?tool=skymap',
      },
    ],
    sources: ['usno-glossary', 'nasa-orion', 'nasa-m45', 'nasa-m42', 'nasa-hubble-glossary'],
  },
  {
    slug: 'seeing-i-przejrzystosc',
    title: 'Seeing i przejrzystość',
    summary: 'Dwie różne rzeczy: jak spokojne i jak czyste jest powietrze.',
    keyPoints: [
      'Seeing mówi, czy obraz jest spokojny i ostry.',
      'Przejrzystość mówi, jak słabe obiekty da się zobaczyć.',
      'Mocno migoczące gwiazdy oznaczają słaby seeing.',
    ],
    sections: [
      {
        heading: 'Seeing: czy powietrze jest spokojne',
        paragraphs: [
          'Atmosfera nie jest jednorodna i ciągle się rusza. Dlatego gwiazdy migoczą, a w teleskopie giną najdrobniejsze szczegóły. Planety migoczą mniej, bo nie są dla nas punktami, tylko małymi tarczami.',
          'Seeing podaje się w sekundach kątowych. Im mniejsza liczba, tym ostrzejszy obraz. Około 1 sekundy kątowej to bardzo dobry wynik nawet w ciemnych miejscach.',
        ],
      },
      {
        heading: 'Oceń seeing bez przyrządów',
        list: [
          'Doskonały: jasne gwiazdy w ogóle nie migoczą.',
          'Bardzo dobry: gwiazdy migoczą lekko, jasne planety wcale.',
          'Dobry: jasne planety migoczą lekko.',
          'Przeciętny: jasne planety migoczą wyraźnie.',
          'Słaby: migocze wszystko, obserwacje nie mają większego sensu.',
        ],
      },
      {
        heading: 'Przejrzystość: czy powietrze jest czyste',
        paragraphs: [
          'Przejrzystość pogarszają pył, dym, zamglenie i wilgoć. W praktyce widzisz jej skutek razem z zanieczyszczeniem światłem.',
          'Prosty test to Mała Niedźwiedzica. Jeśli widzisz wszystkie siedem jej głównych gwiazd, jest bardzo dobrze. Jeśli tylko Gwiazdę Polarną, słabo.',
        ],
      },
      {
        heading: 'Co obserwować w jaką noc',
        list: [
          'Dobry seeing: Księżyc i planety w większym powiększeniu.',
          'Słaby seeing: zmniejsz powiększenie, bo większe pokaże tylko większe rozmycie.',
          'Dobra przejrzystość i ciemne niebo: słabe galaktyki i mgławice.',
        ],
        paragraphs: [
          'Seeing na ekranie [Dzisiaj](/) to szacunek z prognozy pogody, a nie pomiar. Traktuj go jako wskazówkę.',
        ],
      },
    ],
    links: [
      { label: 'Dzisiaj', hint: 'Szacowany seeing i chmury', to: '/' },
      {
        label: 'Lornetka czy teleskop',
        hint: 'Dlaczego powiększenie to nie wszystko',
        to: '/wiedza/lornetka-czy-teleskop',
      },
    ],
    sources: [
      'eso-adaptive-optics',
      'nasa-twinkle',
      'nasa-scintillating',
      'nasa-lunar-program',
      'nasa-photo-guide',
      'planetary-telescope',
    ],
  },
  {
    slug: 'fazy-ksiezyca',
    title: 'Fazy Księżyca a obserwacje',
    summary: 'Kiedy Księżyc przeszkadza, a kiedy sam jest najlepszym celem.',
    keyPoints: [
      'Cykl faz trwa średnio 29,5 dnia.',
      'Słabe obiekty planuj w okolicy nowiu.',
      'Pierwsza kwadra to dobry czas na oglądanie Księżyca wieczorem.',
    ],
    sections: [
      {
        heading: 'Kiedy Księżyc jest na niebie',
        list: [
          'Nów: wschodzi i zachodzi razem ze Słońcem, więc w nocy go nie ma.',
          'Pierwsza kwadra: wschodzi około południa, zachodzi około północy.',
          'Pełnia: wschodzi około zachodu Słońca i świeci przez całą noc.',
          'Ostatnia kwadra: wschodzi około północy, więc wieczór jest ciemny.',
        ],
        paragraphs: [
          'To przybliżenia. Dokładne godziny wschodu i zachodu dla Twojego miejsca są na ekranie [Dzisiaj](/).',
        ],
      },
      {
        heading: 'Kiedy przeszkadza',
        paragraphs: [
          'Blask Księżyca działa jak zanieczyszczenie światłem: gasi słabe gwiazdy, Drogę Mleczną, galaktyki i meteory. Najgorzej jest przez mniej więcej tydzień przed pełnią i tydzień po niej. Przed wschodem Księżyca i po jego zachodzie niebo znów jest ciemne.',
        ],
      },
      {
        heading: 'Kiedy sam jest celem',
        paragraphs: [
          'Kratery najlepiej wyglądają wtedy, gdy część tarczy jest w cieniu. Patrz w pobliżu [terminatora](/wiedza/slowniczek#terminator), czyli granicy światła i cienia.',
          'Przy wąskim sierpie poszukaj [światła popielatego](/wiedza/slowniczek#swiatlo-popielate). Ciemna część tarczy słabo świeci, bo oświetla ją Ziemia.',
        ],
      },
    ],
    links: [
      { label: 'Kalendarz zjawisk', hint: 'Najbliższe fazy i zjawiska', to: '/kosmos/kalendarz' },
      { label: 'Księżyc', hint: 'Położenie i widoczność', to: '/katalogi/MOON' },
      { label: 'Dzisiaj', hint: 'Faza, wschód i zachód', to: '/' },
    ],
    sources: [
      'nasa-moon-phases',
      'usno-moon-phases',
      'nasa-places',
      'nps-stargazing',
      'planetary-photo',
    ],
  },
  {
    slug: 'jak-znalezc-obiekt',
    title: 'Jak znaleźć obiekt na niebie',
    summary: 'Kierunek, wysokość i Gwiazda Polarna w praktyce.',
    keyPoints: [
      'Azymut mówi, w którą stronę patrzeć, a wysokość, jak wysoko.',
      'Gwiazda Polarna zawsze wskazuje północ.',
      'Niebo obraca się o 15° na godzinę, więc położenie obiektu szybko się zmienia.',
    ],
    sections: [
      {
        heading: 'Dwie liczby: azymut i wysokość',
        paragraphs: [
          '[Azymut](/wiedza/slowniczek#azymut) liczy się od północy przez wschód: 0° to północ, 90° wschód, 180° południe, 270° zachód. [Wysokość](/wiedza/slowniczek#wysokosc) to kąt nad horyzontem: 0° to horyzont, 45° połowa drogi w górę, 90° punkt nad głową.',
        ],
      },
      {
        heading: 'Znajdź północ',
        paragraphs: [
          'Odszukaj Wielki Wóz. Dwie gwiazdy na końcu jego „skrzyni”, po stronie przeciwnej do dyszla, wskazują Gwiazdę Polarną. Gdy stoisz do niej twarzą, patrzysz na północ. Wschód masz po prawej, zachód po lewej.',
          'Gwiazda Polarna nie jest najjaśniejsza na niebie, ale prawie się nie przesuwa, bo leży blisko bieguna niebieskiego.',
        ],
      },
      {
        heading: 'Od mapy do nieba',
        list: [
          'Sprawdź na [mapie nieba](/narzedzia?tool=skymap), jaki jasny punkt lub gwiazdozbiór leży blisko celu.',
          'Znajdź ten punkt gołym okiem i przejdź od niego do celu.',
          'Użyj lornetki. Pokazuje większy kawałek nieba niż teleskop, więc łatwiej trafić.',
          'Dopiero potem skieruj w to miejsce teleskop.',
        ],
      },
      {
        heading: 'Poczekaj, aż obiekt będzie wysoko',
        paragraphs: [
          'Nisko nad horyzontem przeszkadzają łuny miast, a obraz jest mniej ostry. Obiekt jest najwyżej, gdy przechodzi przez [południk](/wiedza/slowniczek#poludnik). Tę chwilę pokazuje [wykres wysokości](/narzedzia?tool=altitude).',
        ],
      },
    ],
    links: [
      {
        label: 'Mapa nieba',
        hint: 'Gwiazdozbiory, planety i kierunki',
        to: '/narzedzia?tool=skymap',
      },
      {
        label: 'Wykres wysokości',
        hint: 'Kiedy obiekt jest najwyżej',
        to: '/narzedzia?tool=altitude&object=M42',
      },
      { label: 'Katalog obiektów', hint: 'Co jest widoczne teraz', to: '/katalogi' },
    ],
    sources: [
      'nasa-reference-systems',
      'nasa-north-star',
      'usno-glossary',
      'usno-twilight',
      'nasa-binoculars',
      'nasa-places',
      'planetary-photo',
    ],
  },
  {
    slug: 'pierwsze-zdjecie-nieba',
    title: 'Pierwsze zdjęcie nieba',
    summary: 'Aparat, statyw i ustawienia, od których warto zacząć.',
    keyPoints: [
      'Potrzebujesz statywu, trybu manualnego i szerokiego obiektywu.',
      'Na start: f/2–2,8, 10–30 s, ISO 1600–6400.',
      'Zbyt długi czas zamienia gwiazdy w kreski.',
    ],
    sections: [
      {
        heading: 'Sprzęt',
        list: [
          'Aparat z ręcznym ustawianiem czasu, przysłony i ISO.',
          'Stabilny statyw.',
          'Szerokokątny jasny obiektyw, najlepiej f/2,8 lub jaśniejszy.',
          'Wężyk spustowy, żeby nie poruszyć aparatu.',
          'Zapasowa bateria, bo zimno i długie czasy szybko ją rozładowują.',
        ],
      },
      {
        heading: 'Ustawienia na początek',
        list: [
          'Ostrość: ręcznie, na nieskończoność.',
          'Przysłona: f/2 do f/2,8.',
          'Czas: 10–30 sekund.',
          'ISO: 1600–6400.',
        ],
        paragraphs: [
          'To punkt wyjścia. Zrób kilka zdjęć próbnych, obejrzyj je w powiększeniu i popraw ustawienia.',
        ],
      },
      {
        heading: 'Jak długo naświetlać',
        paragraphs: [
          'Ziemia się obraca, więc przy długim czasie gwiazdy rysują kreski. [Reguła 500](/wiedza/slowniczek#regula-500) daje szybkie przybliżenie: podziel 500 przez ogniskową. Przy matrycy APS-C pomnóż najpierw ogniskową przez 1,5.',
          'Obiektyw 24 mm na APS-C to około 14 sekund. [Kalkulator ekspozycji](/narzedzia?tool=exposure) liczy też regułę NPF, która bierze pod uwagę przysłonę, wielkość piksela i miejsce na niebie.',
        ],
      },
      {
        heading: 'Księżyc fotografuje się inaczej',
        paragraphs: [
          'Księżyc jest jasny, więc czasy są krótkie. Zacznij od ogniskowej co najmniej 200 mm, ISO 100, przysłony f/11–f/16 i czasu od 1/60 do 1/125 sekundy.',
        ],
      },
      {
        heading: 'Kreski gwiazd celowo',
        paragraphs: [
          'Skieruj aparat na Gwiazdę Polarną, a gwiazdy narysują wokół niej łuki. Zamiast jednego bardzo długiego zdjęcia zrób serię, na przykład 120 zdjęć po 30 sekund, i złóż ją w programie. Szum będzie mniejszy, a jedno przypadkowe światło nie zepsuje całości.',
        ],
      },
    ],
    links: [
      {
        label: 'Kalkulator ekspozycji',
        hint: 'Najdłuższy czas dla Twojego obiektywu',
        to: '/narzedzia?tool=exposure',
      },
      {
        label: 'Fazy Księżyca a obserwacje',
        hint: 'Kiedy fotografować Drogę Mleczną',
        to: '/wiedza/fazy-ksiezyca',
      },
    ],
    sources: ['planetary-photo', 'nasa-photo-guide'],
  },
  {
    slug: 'obserwacja-slonca',
    title: 'Bezpieczna obserwacja Słońca',
    summary: 'Jedyny temat w astronomii, w którym jeden błąd może kosztować wzrok.',
    warning: {
      title: 'Nigdy nie patrz na Słońce bez certyfikowanego filtra słonecznego',
      points: [
        'Słońce w teleskopie, lornetce lub obiektywie bez filtra natychmiast powoduje ciężkie uszkodzenie wzroku.',
        'Filtr musi być przeznaczony do obserwacji Słońca i pewnie zamocowany z przodu przyrządu, od strony Słońca.',
        'Filtr wkręcany w okular jest niebezpieczny. Nie używaj go.',
        'Okulary zaćmieniowe nie chronią przy patrzeniu przez przyrząd optyczny.',
      ],
    },
    keyPoints: [
      'Filtr zawsze z przodu przyrządu, nigdy przy oku.',
      'Szukacz też trzeba zasłonić, zdjąć lub wyposażyć w filtr.',
      'Bez filtra zostaje projekcja przez mały otwór, plecami do Słońca.',
    ],
    sections: [
      {
        heading: 'Teleskop, lornetka i aparat',
        list: [
          'Używaj tylko filtra słonecznego zrobionego do Twojego przyrządu i zgodnie z jego instrukcją. Listę sprawdzonych producentów prowadzi Amerykańskie Towarzystwo Astronomiczne (link w źródłach).',
          'Przed każdą obserwacją obejrzyj filtr. Uszkodzonego nie używaj.',
          'Zamocuj go tak, żeby nie zdmuchnął go wiatr i nie spadł po potrąceniu.',
          'Zakryj, zdejmij lub zabezpiecz filtrem szukacz.',
          'Przed pierwszym użyciem poproś o pomoc kogoś doświadczonego, na przykład z klubu astronomicznego.',
        ],
        paragraphs: [
          'Filtr z przodu zatrzymuje światło i ciepło, zanim wpadną do środka. Filtr przy okularze dostaje światło już skupione, które może go przepalić.',
        ],
      },
      {
        heading: 'Bez przyrządu',
        paragraphs: [
          'Na Słońce wolno patrzeć tylko przez okulary zaćmieniowe lub ręczny filtr zgodne z normą ISO 12312‑2. Zwykłe okulary przeciwsłoneczne nie wystarczą, nawet bardzo ciemne. Porysowane lub uszkodzone okulary wyrzuć. Dzieci zawsze muszą być pod opieką.',
          'Ta norma nie obejmuje filtrów do teleskopów i lornetek. Według Amerykańskiego Towarzystwa Astronomicznego taki filtr można uznać za bezpieczny, jeśli spełnia wymagania tej normy co do przepuszczania światła i jakości materiału oraz jest pewnie zamocowany z przodu.',
        ],
      },
      {
        heading: 'Sposób bez patrzenia na Słońce',
        paragraphs: [
          'Zrób mały otwór w kartce, stań plecami do Słońca i rzuć jego obraz na drugą kartkę lub ziemię. Patrz tylko na obraz, nigdy przez otwór.',
          'Obraz można też rzutować teleskopem lub lornetką, ale to sposób dla doświadczonych. Światło może uszkodzić sprzęt, a ktoś może przypadkiem spojrzeć w okular.',
        ],
      },
      {
        heading: 'Zaćmienia',
        paragraphs: [
          'Przy zaćmieniu częściowym i obrączkowym ochrona jest potrzebna cały czas. Bez filtra wolno patrzeć tylko podczas całkowitej fazy zaćmienia całkowitego, gdy Księżyc zasłania całą jasną tarczę. Gdy tylko pojawi się skrawek Słońca, natychmiast wróć do filtra.',
        ],
      },
      {
        heading: 'Co widać przez dobry filtr',
        paragraphs: [
          'Najłatwiej zobaczyć [plamy słoneczne](/wiedza/slowniczek#plama-sloneczna), czyli chłodniejsze i ciemniejsze miejsca. Utrzymują się od kilku dni do kilku miesięcy, więc warto porównywać ich położenie dzień po dniu.',
        ],
      },
    ],
    links: [
      {
        label: 'Filtr słoneczny',
        hint: 'Hasło w słowniczku',
        to: '/wiedza/slowniczek#filtr-sloneczny',
      },
      {
        label: 'Kalendarz zjawisk',
        hint: 'Daty najbliższych zaćmień i innych zjawisk',
        to: '/kosmos/kalendarz',
      },
    ],
    sources: [
      'nasa-eclipse-safety',
      'aas-optics',
      'aas-eye-safety',
      'aas-suppliers',
      'aas-projection',
      'nasa-sun',
    ],
  },
];

export function findGuide(slug: string | undefined): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
