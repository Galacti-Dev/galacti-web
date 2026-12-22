import { normalizeSearchText } from '../../lib/text';
import type { SourceId } from './sources';

export type GlossaryGroup = 'niebo' | 'obiekty' | 'sprzet' | 'warunki' | 'fotografia';

export const GLOSSARY_GROUP_LABEL: Record<GlossaryGroup, string> = {
  niebo: 'Niebo i współrzędne',
  obiekty: 'Obiekty i odległości',
  sprzet: 'Sprzęt',
  warunki: 'Warunki',
  fotografia: 'Fotografia',
};

export interface GlossaryTerm {
  /** Also the anchor: /wiedza/slowniczek#id */
  id: string;
  term: string;
  group: GlossaryGroup;
  definition: string;
  aliases?: string[];
  sources: SourceId[];
  see?: { to: string; label: string };
}

export const GLOSSARY: GlossaryTerm[] = [
  {
    id: 'azymut',
    term: 'Azymut',
    group: 'niebo',
    definition:
      'Kierunek na horyzoncie mierzony w stopniach od północy przez wschód. Wschód to 90°, południe 180°, zachód 270°.',
    aliases: ['kierunek'],
    sources: ['usno-glossary', 'nasa-reference-systems'],
    see: { to: '/wiedza/jak-znalezc-obiekt', label: 'Jak znaleźć obiekt na niebie' },
  },
  {
    id: 'biegun-niebieski',
    term: 'Biegun niebieski',
    group: 'niebo',
    definition:
      'Punkt, w którym przedłużona oś obrotu Ziemi przecina sferę niebieską. Wokół niego pozornie krążą gwiazdy. Blisko północnego leży Gwiazda Polarna.',
    sources: ['usno-glossary', 'nasa-north-star'],
  },
  {
    id: 'deklinacja',
    term: 'Deklinacja',
    group: 'niebo',
    definition:
      'Odpowiednik szerokości geograficznej na niebie. Równik niebieski ma 0°, bieguny +90° i −90°.',
    aliases: ['Dec'],
    sources: ['usno-glossary', 'nasa-reference-systems'],
  },
  {
    id: 'ekliptyka',
    term: 'Ekliptyka',
    group: 'niebo',
    definition:
      'Pozorna droga Słońca po niebie w ciągu roku. W jej pobliżu znajdziesz też planety.',
    sources: ['usno-glossary', 'nasa-reference-systems'],
  },
  {
    id: 'faza-ksiezyca',
    term: 'Faza Księżyca',
    group: 'niebo',
    definition:
      'Wygląd oświetlonej części Księżyca widziany z Ziemi. Pełny cykl faz trwa średnio 29,5 dnia.',
    aliases: ['kwadra', 'sierp'],
    sources: ['usno-moon-phases', 'nasa-moon-phases'],
    see: { to: '/wiedza/fazy-ksiezyca', label: 'Fazy Księżyca a obserwacje' },
  },
  {
    id: 'gorowanie',
    term: 'Górowanie',
    group: 'niebo',
    definition:
      'Chwila, w której obiekt przechodzi przez południk i jest najwyżej na niebie. Inaczej kulminacja górna.',
    aliases: ['kulminacja', 'tranzyt'],
    sources: ['usno-glossary', 'usno-twilight'],
    see: { to: '/narzedzia?tool=altitude', label: 'Wykres wysokości' },
  },
  {
    id: 'gwiazda-polarna',
    term: 'Gwiazda Polarna',
    group: 'niebo',
    definition:
      'Gwiazda leżąca blisko północnego bieguna niebieskiego. Prawie się nie przesuwa, więc wskazuje północ.',
    aliases: ['Polaris'],
    sources: ['nasa-north-star'],
  },
  {
    id: 'gwiazdozbior',
    term: 'Gwiazdozbiór',
    group: 'niebo',
    definition:
      'Jeden z 88 obszarów, na które podzielono niebo. Potocznie: wzór tworzony przez jasne gwiazdy.',
    aliases: ['konstelacja'],
    sources: ['nasa-hubble-glossary', 'noirlab-constellations'],
    see: { to: '/narzedzia?tool=skymap', label: 'Mapa nieba' },
  },
  {
    id: 'koniunkcja',
    term: 'Koniunkcja',
    group: 'niebo',
    definition:
      'Ustawienie, w którym dwa ciała mają na niebie tę samą długość ekliptyczną lub rektascensję. Na niebie są wtedy zwykle blisko siebie.',
    aliases: ['złączenie'],
    sources: ['usno-glossary'],
    see: { to: '/kosmos/kalendarz', label: 'Kalendarz zjawisk' },
  },
  {
    id: 'noc-astronomiczna',
    term: 'Noc astronomiczna',
    group: 'niebo',
    definition:
      'Czas między końcem wieczornego a początkiem porannego zmierzchu astronomicznego. Słońce jest wtedy ponad 18° pod horyzontem.',
    sources: ['usno-twilight'],
    see: { to: '/', label: 'Dzisiaj' },
  },
  {
    id: 'now',
    term: 'Nów',
    group: 'niebo',
    definition:
      'Faza, w której zwrócona do Ziemi strona Księżyca jest nieoświetlona. Księżyc jest na niebie w dzień, a noce są ciemne.',
    sources: ['usno-moon-phases', 'nasa-moon-phases'],
  },
  {
    id: 'opozycja',
    term: 'Opozycja',
    group: 'niebo',
    definition:
      'Ustawienie, w którym dwa ciała leżą po przeciwnych stronach nieba. Planeta w opozycji do Słońca jest naprzeciw niego, więc widać ją w nocy.',
    sources: ['usno-glossary'],
    see: { to: '/kosmos/kalendarz', label: 'Kalendarz zjawisk' },
  },
  {
    id: 'pelnia',
    term: 'Pełnia',
    group: 'niebo',
    definition:
      'Faza, w której widać całą oświetloną stronę Księżyca. Wschodzi on wtedy około zachodu Słońca i zachodzi około jego wschodu.',
    sources: ['usno-moon-phases', 'nasa-moon-phases'],
  },
  {
    id: 'perygeum',
    term: 'Perygeum i apogeum',
    group: 'niebo',
    definition:
      'Perygeum to punkt orbity najbliższy Ziemi, a apogeum najdalszy.',
    aliases: ['apogeum'],
    sources: ['usno-glossary'],
  },
  {
    id: 'poludnik',
    term: 'Południk',
    group: 'niebo',
    definition:
      'Linia na niebie biegnąca od północy na południe przez punkt nad Twoją głową. Obiekty są na niej najwyżej.',
    sources: ['usno-glossary', 'usno-twilight'],
  },
  {
    id: 'rektascensja',
    term: 'Rektascensja',
    group: 'niebo',
    definition:
      'Odpowiednik długości geograficznej na niebie. Podaje się ją zwykle w godzinach: 1 godzina to 15°.',
    aliases: ['RA'],
    sources: ['usno-glossary', 'nasa-reference-systems'],
  },
  {
    id: 'rownik-niebieski',
    term: 'Równik niebieski',
    group: 'niebo',
    definition:
      'Rzut ziemskiego równika na niebo. Dzieli je na półkulę północną i południową.',
    sources: ['usno-glossary', 'nasa-reference-systems'],
  },
  {
    id: 'rownonoc',
    term: 'Równonoc',
    group: 'niebo',
    definition:
      'Moment, w którym środek Słońca przechodzi nad równikiem. Zaczyna się wtedy astronomiczna wiosna lub jesień.',
    sources: ['usno-glossary', 'nasa-reference-systems'],
  },
  {
    id: 'sfera-niebieska',
    term: 'Sfera niebieska',
    group: 'niebo',
    definition:
      'Wyobrażona kula wokół Ziemi, na której umieszcza się gwiazdy i planety, żeby podawać ich położenie.',
    sources: ['usno-glossary', 'nasa-hubble-glossary'],
  },
  {
    id: 'swiatlo-popielate',
    term: 'Światło popielate',
    group: 'niebo',
    definition:
      'Słaby blask ciemnej części Księżyca przy wąskim sierpie. To światło słoneczne odbite od Ziemi.',
    sources: ['nasa-moon-phases'],
  },
  {
    id: 'terminator',
    term: 'Terminator',
    group: 'niebo',
    definition:
      'Granica między oświetloną a ciemną częścią Księżyca lub planety.',
    sources: ['usno-glossary'],
    see: { to: '/wiedza/fazy-ksiezyca', label: 'Fazy Księżyca a obserwacje' },
  },
  {
    id: 'wysokosc',
    term: 'Wysokość',
    group: 'niebo',
    definition:
      'Kąt obiektu nad horyzontem. 0° to horyzont, 90° to zenit.',
    aliases: ['elewacja'],
    sources: ['usno-glossary', 'nasa-reference-systems'],
    see: { to: '/narzedzia?tool=altitude', label: 'Wykres wysokości' },
  },
  {
    id: 'zacmienie-ksiezyca',
    term: 'Zaćmienie Księżyca',
    group: 'niebo',
    definition:
      'Zjawisko, w którym Księżyc przechodzi przez cień Ziemi.',
    sources: ['usno-glossary'],
    see: { to: '/kosmos/kalendarz', label: 'Kalendarz zjawisk' },
  },
  {
    id: 'zacmienie-slonca',
    term: 'Zaćmienie Słońca',
    group: 'niebo',
    definition:
      'Zjawisko, w którym Księżyc zasłania Słońce. Patrz na nie tylko przez certyfikowany filtr.',
    sources: ['usno-glossary', 'nasa-eclipse-safety'],
    see: { to: '/wiedza/obserwacja-slonca', label: 'Bezpieczna obserwacja Słońca' },
  },
  {
    id: 'zenit',
    term: 'Zenit',
    group: 'niebo',
    definition:
      'Punkt nieba dokładnie nad Twoją głową.',
    sources: ['usno-glossary', 'nasa-reference-systems'],
  },
  {
    id: 'zmierzch',
    term: 'Zmierzch',
    group: 'niebo',
    definition:
      'Czas po zachodzie Słońca, gdy niebo jest jeszcze jasne. Cywilny kończy się, gdy Słońce jest 6° pod horyzontem, żeglarski przy 12°, astronomiczny przy 18°.',
    aliases: ['świt', 'brzask', 'zmierzch cywilny', 'zmierzch żeglarski', 'zmierzch astronomiczny'],
    sources: ['usno-twilight', 'usno-glossary'],
  },
  {
    id: 'czarna-dziura',
    term: 'Czarna dziura',
    group: 'obiekty',
    definition:
      'Obiekt o tak silnej grawitacji, że nie może z niego uciec nawet światło.',
    sources: ['esa-wordbank'],
  },
  {
    id: 'czerwony-olbrzym',
    term: 'Czerwony olbrzym',
    group: 'obiekty',
    definition:
      'Gwiazda, której w jądrze skończył się wodór. Jej zewnętrzne warstwy bardzo się rozszerzają.',
    sources: ['esa-wordbank'],
  },
  {
    id: 'droga-mleczna',
    term: 'Droga Mleczna',
    group: 'obiekty',
    definition:
      'Galaktyka spiralna, w której leży Układ Słoneczny. Na ciemnym niebie widać ją jako jasną smugę.',
    sources: ['esa-wordbank', 'nasa-hubble-glossary', 'nasa-places'],
  },
  {
    id: 'egzoplaneta',
    term: 'Egzoplaneta',
    group: 'obiekty',
    definition:
      'Planeta poza Układem Słonecznym.',
    sources: ['esa-wordbank'],
  },
  {
    id: 'galaktyka',
    term: 'Galaktyka',
    group: 'obiekty',
    definition:
      'Ogromny zbiór gwiazd, gazu, pyłu i ciemnej materii, utrzymywany razem przez grawitację.',
    sources: ['esa-wordbank'],
    see: { to: '/katalogi/M31', label: 'Galaktyka Andromedy (M31)' },
  },
  {
    id: 'gromada-kulista',
    term: 'Gromada kulista',
    group: 'obiekty',
    definition:
      'Zwarta kula od dziesiątek tysięcy do milionów starych gwiazd.',
    sources: ['esa-wordbank'],
    see: { to: '/katalogi/M13', label: 'Gromada kulista M13' },
  },
  {
    id: 'gromada-otwarta',
    term: 'Gromada otwarta',
    group: 'obiekty',
    definition:
      'Luźna grupa od kilkudziesięciu do kilkuset gwiazd. Przykładem są Plejady.',
    sources: ['esa-wordbank', 'nasa-hubble-glossary'],
    see: { to: '/katalogi/M45', label: 'Plejady (M45)' },
  },
  {
    id: 'gwiazda-podwojna',
    term: 'Gwiazda podwójna',
    group: 'obiekty',
    definition:
      'Dwie gwiazdy powiązane grawitacją, krążące wokół wspólnego środka masy.',
    aliases: ['układ podwójny'],
    sources: ['nasa-hubble-glossary'],
  },
  {
    id: 'jednostka-astronomiczna',
    term: 'Jednostka astronomiczna',
    group: 'obiekty',
    definition:
      'Miara odległości w Układzie Słonecznym, w przybliżeniu odległość Ziemi od Słońca. Dokładnie 149 597 870 700 m.',
    aliases: ['au'],
    sources: ['usno-glossary', 'nasa-hubble-glossary'],
  },
  {
    id: 'katalog-caldwella',
    term: 'Katalog Caldwella',
    group: 'obiekty',
    definition:
      'Lista 109 obiektów dla miłośników astronomii, ułożona przez Patricka Moore’a jako uzupełnienie katalogu Messiera.',
    sources: ['nasa-caldwell'],
    see: { to: '/katalogi?filter=Caldwell', label: 'Obiekty Caldwella' },
  },
  {
    id: 'katalog-messiera',
    term: 'Katalog Messiera',
    group: 'obiekty',
    definition:
      'Lista 110 jasnych gromad, mgławic i galaktyk. Zaczął ją w XVIII wieku Charles Messier, żeby nie mylić ich z kometami.',
    sources: ['nasa-messier'],
    see: { to: '/katalogi?filter=Messier', label: 'Obiekty Messiera' },
  },
  {
    id: 'kometa',
    term: 'Kometa',
    group: 'obiekty',
    definition:
      'Bryła lodu, pyłu i skał. W pobliżu Słońca ogrzewa się, uwalnia gaz i czasem tworzy warkocz.',
    sources: ['esa-wordbank', 'nasa-hubble-glossary'],
  },
  {
    id: 'meteor',
    term: 'Meteor',
    group: 'obiekty',
    definition:
      'Smuga światła na niebie, gdy okruch skalny z kosmosu spala się w atmosferze. Potocznie „spadająca gwiazda”.',
    aliases: ['spadająca gwiazda'],
    sources: ['nasa-meteors', 'nasa-hubble-glossary'],
  },
  {
    id: 'meteoryt',
    term: 'Meteoryt',
    group: 'obiekty',
    definition:
      'Kawałek skały z kosmosu, który przetrwał przelot przez atmosferę i spadł na ziemię.',
    sources: ['nasa-meteors', 'nasa-hubble-glossary'],
  },
  {
    id: 'mglawica',
    term: 'Mgławica',
    group: 'obiekty',
    definition:
      'Obłok gazu i pyłu między gwiazdami. W wielu mgławicach rodzą się gwiazdy.',
    sources: ['esa-wordbank', 'nasa-hubble-glossary'],
    see: { to: '/katalogi/M42', label: 'Wielka Mgławica w Orionie (M42)' },
  },
  {
    id: 'mglawica-planetarna',
    term: 'Mgławica planetarna',
    group: 'obiekty',
    definition:
      'Świecący gaz odrzucony przez umierającą gwiazdę. Mimo nazwy nie ma nic wspólnego z planetami.',
    sources: ['esa-wordbank'],
    see: { to: '/katalogi/M57', label: 'Mgławica Pierścień (M57)' },
  },
  {
    id: 'planeta-karlowata',
    term: 'Planeta karłowata',
    group: 'obiekty',
    definition:
      'Niemal kuliste ciało krążące wokół Słońca, które nie oczyściło swojej okolicy z innych obiektów.',
    sources: ['esa-wordbank'],
  },
  {
    id: 'planetoida',
    term: 'Planetoida',
    group: 'obiekty',
    definition:
      'Skalne ciało krążące wokół Słońca, zwykle o nieregularnym kształcie. Większość znanych leży między Marsem a Jowiszem.',
    aliases: ['asteroida'],
    sources: ['esa-wordbank'],
  },
  {
    id: 'plama-sloneczna',
    term: 'Plama słoneczna',
    group: 'obiekty',
    definition:
      'Obszar na Słońcu chłodniejszy i ciemniejszy od otoczenia. Obserwuj tylko z filtrem słonecznym z przodu przyrządu.',
    sources: ['nasa-sun', 'nasa-hubble-glossary'],
    see: { to: '/wiedza/obserwacja-slonca', label: 'Bezpieczna obserwacja Słońca' },
  },
  {
    id: 'radiant',
    term: 'Radiant',
    group: 'obiekty',
    definition:
      'Punkt nieba, z którego zdają się wylatywać meteory danego roju.',
    sources: ['nasa-perseids'],
  },
  {
    id: 'rok-swietlny',
    term: 'Rok świetlny',
    group: 'obiekty',
    definition:
      'Odległość, jaką światło pokonuje w próżni w ciągu roku: około 10 bilionów kilometrów.',
    sources: ['usno-glossary', 'nasa-hubble-glossary'],
  },
  {
    id: 'roj-meteorow',
    term: 'Rój meteorów',
    group: 'obiekty',
    definition:
      'Okres, w którym widać więcej meteorów niż zwykle, bo Ziemia przechodzi przez pył zostawiony przez kometę lub, rzadziej, planetoidę.',
    aliases: ['deszcz meteorów'],
    sources: ['nasa-meteors'],
    see: { to: '/kosmos/kalendarz', label: 'Kalendarz zjawisk' },
  },
  {
    id: 'supernowa',
    term: 'Supernowa',
    group: 'obiekty',
    definition:
      'Potężny wybuch, na przykład na końcu życia bardzo masywnej gwiazdy.',
    sources: ['esa-wordbank'],
  },
  {
    id: 'apertura',
    term: 'Apertura',
    group: 'sprzet',
    definition:
      'Średnica głównego lustra lub soczewki. Decyduje o tym, ile światła zbiera teleskop.',
    aliases: ['średnica obiektywu'],
    sources: ['planetary-telescope', 'nasa-telescopes'],
    see: { to: '/wiedza/lornetka-czy-teleskop', label: 'Lornetka czy teleskop' },
  },
  {
    id: 'filtr-sloneczny',
    term: 'Filtr słoneczny',
    group: 'sprzet',
    definition:
      'Filtr przeznaczony do obserwacji Słońca. W teleskopie, lornetce i aparacie mocuje się go zawsze z przodu, nigdy przy oku.',
    aliases: ['folia słoneczna'],
    sources: ['aas-optics', 'nasa-eclipse-safety'],
    see: { to: '/wiedza/obserwacja-slonca', label: 'Bezpieczna obserwacja Słońca' },
  },
  {
    id: 'goto',
    term: 'GoTo',
    group: 'sprzet',
    definition:
      'Teleskop z komputerowym montażem, który sam ustawia się na wybrany obiekt.',
    sources: ['planetary-telescope'],
  },
  {
    id: 'montaz-azymutalny',
    term: 'Montaż azymutalny',
    group: 'sprzet',
    definition:
      'Podstawa teleskopu, która rusza się w górę, w dół i na boki, jak głowica statywu.',
    aliases: ['alt-az'],
    sources: ['planetary-telescope'],
  },
  {
    id: 'montaz-paralaktyczny',
    term: 'Montaż paralaktyczny',
    group: 'sprzet',
    definition:
      'Podstawa teleskopu z jedną osią równoległą do osi Ziemi. Ułatwia śledzenie obiektów na obracającym się niebie.',
    aliases: ['równikowy'],
    sources: ['planetary-telescope', 'nasa-reference-systems'],
  },
  {
    id: 'ogniskowa',
    term: 'Ogniskowa',
    group: 'sprzet',
    definition:
      'Odległość od soczewki lub lustra do punktu, w którym skupia się światło. Podaje się ją w milimetrach.',
    sources: ['nasa-hubble-glossary'],
  },
  {
    id: 'okular',
    term: 'Okular',
    group: 'sprzet',
    definition:
      'Soczewka lub zestaw soczewek najbliżej oka. Zmiana okularu zmienia powiększenie.',
    sources: ['nasa-hubble-glossary', 'planetary-telescope'],
  },
  {
    id: 'pole-widzenia',
    term: 'Pole widzenia',
    group: 'sprzet',
    definition:
      'Kawałek nieba widoczny naraz w przyrządzie, podawany jako kąt. Lornetki mają zwykle większe niż teleskopy.',
    sources: ['nasa-hubble-glossary', 'nasa-binoculars'],
  },
  {
    id: 'powiekszenie',
    term: 'Powiększenie',
    group: 'sprzet',
    definition:
      'Ogniskowa teleskopu podzielona przez ogniskową okularu. W lornetce to pierwsza liczba, np. 10 w 10×50.',
    sources: ['planetary-telescope', 'nasa-binoculars'],
  },
  {
    id: 'reflektor',
    term: 'Reflektor',
    group: 'sprzet',
    definition:
      'Teleskop, w którym światło zbiera lustro.',
    aliases: ['teleskop zwierciadlany'],
    sources: ['planetary-telescope', 'nasa-telescopes'],
  },
  {
    id: 'refraktor',
    term: 'Refraktor',
    group: 'sprzet',
    definition:
      'Teleskop, w którym światło zbiera soczewka.',
    aliases: ['luneta'],
    sources: ['planetary-telescope', 'nasa-telescopes'],
  },
  {
    id: 'adaptacja-wzroku',
    term: 'Adaptacja wzroku',
    group: 'warunki',
    definition:
      'Przyzwyczajanie się oczu do ciemności. Zajmuje około 20–30 minut, czasem dłużej.',
    aliases: ['widzenie nocne'],
    sources: ['nps-stargazing', 'nasa-places'],
    see: { to: '/wiedza/adaptacja-wzroku', label: 'Adaptacja wzroku do ciemności' },
  },
  {
    id: 'indeks-kp',
    term: 'Indeks Kp',
    group: 'warunki',
    definition:
      'Miara zaburzeń pola magnetycznego Ziemi od 0 do 9, wyznaczana co 3 godziny. Od 5 mówi się o burzy geomagnetycznej.',
    aliases: ['Kp', 'burza geomagnetyczna'],
    sources: ['noaa-kp'],
    see: { to: '/kosmos/zorza', label: 'Prognoza zorzy' },
  },
  {
    id: 'jasnosc-absolutna',
    term: 'Jasność absolutna',
    group: 'warunki',
    definition:
      'Jasność, jaką obiekt miałby z odległości około 32,6 roku świetlnego. Pozwala porównać gwiazdy bez wpływu odległości.',
    sources: ['nasa-hubble-glossary'],
  },
  {
    id: 'magnitudo',
    term: 'Magnitudo',
    group: 'warunki',
    definition:
      'Miara jasności obiektów na niebie. Im mniejsza liczba, tym jaśniejszy obiekt. Różnica 5 magnitudo to 100 razy.',
    aliases: ['mag', 'jasność', 'wielkość gwiazdowa'],
    sources: ['usno-glossary', 'nasa-orion'],
    see: { to: '/wiedza/magnitudo', label: 'Jak czytać magnitudo' },
  },
  {
    id: 'przejrzystosc',
    term: 'Przejrzystość',
    group: 'warunki',
    definition:
      'Miara tego, jak czyste jest powietrze. Pogarszają ją pył, dym, zamglenie i wilgoć.',
    aliases: ['transparentność'],
    sources: ['nasa-lunar-program'],
    see: { to: '/wiedza/seeing-i-przejrzystosc', label: 'Seeing i przejrzystość' },
  },
  {
    id: 'seeing',
    term: 'Seeing',
    group: 'warunki',
    definition:
      'Miara spokoju atmosfery. Przy słabym seeingu gwiazdy mocno migoczą, a obraz w teleskopie jest rozmyty.',
    aliases: ['migotanie'],
    sources: ['nasa-lunar-program', 'eso-adaptive-optics'],
    see: { to: '/wiedza/seeing-i-przejrzystosc', label: 'Seeing i przejrzystość' },
  },
  {
    id: 'skala-bortlea',
    term: "Skala Bortle'a",
    group: 'warunki',
    definition:
      'Dziewięciostopniowa skala jasności nocnego nieba. Klasa 1 to niebo najciemniejsze, 9 to centrum dużego miasta.',
    aliases: ['Bortle'],
    sources: ['nps-metrics', 'nasa-places'],
    see: { to: '/wiedza/skala-bortlea', label: "Skala Bortle'a i ciemne niebo" },
  },
  {
    id: 'sqm',
    term: 'SQM',
    group: 'warunki',
    definition:
      'Miernik jasności nieba i podawana przez niego wartość w magnitudo na sekundę kątową do kwadratu. Większa liczba to ciemniejsze niebo.',
    aliases: ['jasność nieba'],
    sources: ['nps-metrics', 'nasa-photo-guide'],
    see: { to: '/wiedza/skala-bortlea', label: "Skala Bortle'a i ciemne niebo" },
  },
  {
    id: 'wiatr-sloneczny',
    term: 'Wiatr słoneczny',
    group: 'warunki',
    definition:
      'Strumień naładowanych cząstek płynący ze Słońca. Wywołuje zorze.',
    sources: ['nasa-hubble-glossary'],
    see: { to: '/kosmos/zorza', label: 'Prognoza zorzy' },
  },
  {
    id: 'zanieczyszczenie-swiatlem',
    term: 'Zanieczyszczenie światłem',
    group: 'warunki',
    definition:
      'Rozjaśnienie nocnego nieba przez sztuczne oświetlenie. Zasłania słabsze gwiazdy.',
    aliases: ['łuna'],
    sources: ['nasa-places'],
  },
  {
    id: 'zasieg-gwiazdowy',
    term: 'Zasięg gwiazdowy',
    group: 'warunki',
    definition:
      'Jasność najsłabszej gwiazdy, jaką widzisz gołym okiem. Mówi, jak ciemne jest Twoje niebo.',
    aliases: ['graniczna wielkość gwiazdowa', 'NELM'],
    sources: ['nasa-orion', 'nps-metrics'],
  },
  {
    id: 'zorza',
    term: 'Zorza polarna',
    group: 'warunki',
    definition:
      'Świecenie górnych warstw atmosfery, w które uderzają elektrony prowadzone przez pole magnetyczne Ziemi.',
    aliases: ['aurora'],
    sources: ['noaa-aurora'],
    see: { to: '/kosmos/zorza', label: 'Prognoza zorzy' },
  },
  {
    id: 'iso',
    term: 'ISO',
    group: 'fotografia',
    definition:
      'Ustawienie czułości aparatu. Wyższe pozwala skrócić czas, ale zdjęcie ma więcej szumu.',
    sources: ['nasa-photo-guide', 'planetary-photo'],
  },
  {
    id: 'przyslona',
    term: 'Liczba przysłony',
    group: 'fotografia',
    definition:
      'Stosunek ogniskowej do średnicy otworu obiektywu, np. f/2,8. Mniejsza liczba wpuszcza więcej światła.',
    aliases: ['przysłona', 'f/', 'światłosiła'],
    sources: ['nasa-photo-guide'],
  },
  {
    id: 'raw',
    term: 'RAW',
    group: 'fotografia',
    definition:
      'Format zdjęcia, który zachowuje pełne dane z matrycy. Można go mocniej obrabiać bez utraty jakości.',
    sources: ['nasa-photo-guide'],
  },
  {
    id: 'regula-500',
    term: 'Reguła 500',
    group: 'fotografia',
    definition:
      'Szybki sposób na najdłuższy czas bez kresek gwiazd: 500 podzielone przez ogniskową. To przybliżenie na początek.',
    sources: ['planetary-photo', 'nasa-photo-guide'],
    see: { to: '/narzedzia?tool=exposure', label: 'Kalkulator ekspozycji' },
  },
  {
    id: 'regula-npf',
    term: 'Reguła NPF',
    group: 'fotografia',
    definition:
      'Sposób liczenia najdłuższego czasu naświetlania. W kalkulatorze Galacti uwzględnia przysłonę, wielkość piksela, ogniskową i deklinację.',
    aliases: ['NPF'],
    sources: ['galacti-exposure'],
    see: { to: '/narzedzia?tool=exposure', label: 'Kalkulator ekspozycji' },
  },
  {
    id: 'skladanie-zdjec',
    term: 'Składanie zdjęć',
    group: 'fotografia',
    definition:
      'Łączenie wielu krótszych zdjęć w jedno. Zmniejsza szum w porównaniu z jednym bardzo długim ujęciem.',
    aliases: ['stacking', 'stackowanie'],
    sources: ['planetary-photo', 'nasa-photo-guide'],
    see: { to: '/wiedza/pierwsze-zdjecie-nieba', label: 'Pierwsze zdjęcie nieba' },
  },
];

function matchTerms(
  terms: readonly GlossaryTerm[],
  q: string,
  group: GlossaryGroup | 'all',
): GlossaryTerm[] {
  const rank = (t: GlossaryTerm): number => {
    if (!q) return 0;
    const name = normalizeSearchText(t.term);
    if (name.startsWith(q)) return 0;
    if (name.includes(q)) return 1;
    if (t.aliases?.some((a) => normalizeSearchText(a).includes(q))) return 2;
    return normalizeSearchText(t.definition).includes(q) ? 3 : -1;
  };
  return terms
    .map((t) => ({ t, r: rank(t) }))
    .filter(({ t, r }) => r >= 0 && (group === 'all' || t.group === group))
    .sort((a, b) => a.r - b.r || a.t.term.localeCompare(b.t.term, 'pl'))
    .map(({ t }) => t);
}

/** Terms in Polish order: matches in the name first, then in aliases and definitions. */
export function searchGlossary(
  terms: readonly GlossaryTerm[],
  rawQuery: string,
  group: GlossaryGroup | 'all' = 'all',
): GlossaryTerm[] {
  const q = normalizeSearchText(rawQuery);
  let results = matchTerms(terms, q, group);
  // Polish endings change ("lornetka", "w lornetce"), so retry without the last letters.
  for (let cut = 1; cut <= 2 && results.length === 0 && q.length - cut >= 4; cut++) {
    results = matchTerms(terms, q.slice(0, -cut), group);
  }
  return results;
}
