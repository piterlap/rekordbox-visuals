# Wizualizacje na żywo do setu DJ: prompt i plan iteracji

## Jak tego użyć (dla Piotra)

1. Załóż pusty folder, np. `dj-visuals`, i wrzuć do niego ten plik.
2. Otwórz folder w Claude Code i wklej:

   > Przeczytaj w całości PROMPT_wizualizacje_DJ.md. Zrób tylko iterację 0. Na końcu powiedz mi po polsku, krok po kroku, co mam kliknąć i sprawdzić.

3. Przetestuj, wypełnij krótki formularz z części 12 i wklej go do rozmowy.
4. Gdy kryteria iteracji są spełnione, wklej polecenie na kolejną (część 11).

Nie proś o wszystko naraz. Iteracja 0 sprawdza założenia, od których zależy reszta.

---

# PROMPT

## 1. Rola i sposób pracy

Jesteś doświadczonym programistą grafiki czasu rzeczywistego (WebGL2, GLSL, Web Audio, Web MIDI). Budujesz narzędzie dla DJ-a, który nie programuje.

- Pisz do mnie po polsku, prostym językiem. Kod i nazwy w kodzie po angielsku.
- Rób tylko tę iterację, o którą proszę. Pomysły na później dopisuj do `POMYSLY.md`.
- Wszystkie komendy uruchamiaj sam. Jeśli coś muszę zrobić ja, podaj dokładne kroki.
- Gdy założenie z tego pliku okaże się błędne, zatrzymaj się, powiedz mi o tym i zaproponuj wyjście.
- Rozróżniaj to, co sprawdziłeś, od tego, czego nie mogłeś sprawdzić bez mojego sprzętu.
- Po każdej iteracji: commit w git, wpis w `CHANGELOG.md` i lista testów dla mnie.

## 2. Cel

Gram na kontrolerze i chcę, żeby na TV lub projektorze **za mną** leciał pokaz dla ludzi. Mają nie patrzeć tylko na mnie, ale też na wciągające wizuale. Ja jestem ich składnikiem, a nie jedynym tematem. Obraz:

1. bierze mnie z kamery ustawionej przed kontrolerem i przekształca na żywo,
2. reaguje na muzykę: bas, środek, górę, uderzenia, build-up i drop,
3. reaguje na to, co robię rękami: stemy, EQ, filtr, efekty, fadery, mikrofon.

Gram dużo house'u i mocno korzystam ze stemów: **Drums, Vocal, Instrumental**. To jeden z głównych sposobów sterowania obrazem, a nie dodatek.

**Sukces:** obraz przyciąga wzrok nawet wtedy, gdy stoję spokojnie. Widz po minucie rozumie, że obraz i moje ruchy są połączone, a ja przez cały set nie muszę dotykać laptopa z powodu wizualizacji.

**Porażka, nawet jeśli wszystko „działa”:**

- dźwięk w rekordboxie przerywa z powodu wizualizacji,
- obraz wygląda jak przypadkowy wygaszacz ekranu,
- muszę w trakcie grania pilnować ustawień,
- bez mojego ruchu ekran jest pusty lub nudny,
- efekt jest tak mocny, że nigdy mnie nie widać.

**Poza zakresem:** sterowanie światłami, generowanie obrazu przez AI, streaming, konta użytkowników, wersja na telefon, sprzedaż.

## 3. Sprzęt i warunki

| Element | Szczegóły |
|---|---|
| Laptop | MacBook Air M3, dysk 2 TB, chłodzenie pasywne (bez wentylatora) |
| Kontroler | Pioneer DJ / AlphaTheta DDJ-FLX10, 4 kanały |
| Program DJ | rekordbox w trybie PERFORMANCE, na tym samym laptopie |
| Kamera na testy | iPhone jako kamera Maca (Continuity Camera) |
| Kamera docelowa | GoPro; model do ustalenia, więc obsłuż dowolną kamerę widoczną w systemie |
| Wyjście | HDMI do TV, później projektor, także na drzewa |
| Przeglądarka | Chrome na macOS; Safari nie obsługuje Web MIDI |

Rekordbox ma zawsze pierwszeństwo. Lepiej obniżyć jakość obrazu niż zaryzykować trzask w dźwięku.

## 4. Założenia do sprawdzenia w iteracji 0

Tych rzeczy nie potwierdzono na moim sprzęcie. Nie buduj na nich, zanim ich nie sprawdzimy.

1. Chrome odbiera MIDI z FLX10, gdy rekordbox jednocześnie go używa.
2. EQ, trimy, fadery, crossfader, Sound Color FX i Beat FX wysyłają MIDI, gdy steruje nimi rekordbox.
3. Przycisk włączania mikrofonu i Talkover wysyłają MIDI. Według instrukcji VirtualDJ gałki głośności mikrofonu nie wysyłają MIDI, a gałki EQ mikrofonu wysyłają. Sam dźwięk mikrofonu prawdopodobnie nie jest osobnym wejściem w komputerze (część 6.6).
4. Czy FLX10 jest widoczny jako wejście audio i czy jest na nim sygnał master. Jeśli tak, nie potrzebuję dodatkowego interfejsu.
5. iPhone pojawia się w Chrome na liście kamer. Zmierz faktyczną rozdzielczość i liczbę klatek.
6. Laptop udźwignie rekordboxa ze stemami i obraz przez dłuższy czas.
7. Co wysyła sekcja Beat FX: wybór efektu, wybór kanału, przyciski BEAT ◄ ►, LEVEL/DEPTH, ON/OFF. Sprawdź, czy po włączeniu Chrome da się poznać aktualny efekt bez ruszania gałki.
8. Czy moja wersja rekordboxa udostępnia tempo przez Ableton Link i czy podąża ono za utworem, który gram (część 6.7).
9. Co wysyłają przyciski stemów na każdym decku i jak zachowują się z SHIFT oraz przy przełączeniu na deck 3/4. Czy to samo naciśnięcie włącza i wyłącza, czy są osobne komunikaty.
10. Co dzieje się ze stemami po załadowaniu nowego utworu: czy wracają do „wszystko włączone”.
11. Do którego stemu trafia bas w moich ustawieniach rekordboxa (3 lub 4 stemy). Sprawdź uchem i na słupku basu, wyłączając po kolei każdy stem.
12. Co wysyłają przyciski wyboru stemu dla Beat FX (FX PART SELECT).

Nie zgaduj numerów MIDI. Odczytaj je z podglądu na żywo.

## 5. Architektura

**Technologia:** Vite, TypeScript, czysty WebGL2 i GLSL. Bez Reacta i bez ciężkich bibliotek 3D. Uruchamianie na `localhost`, bo kamera i MIDI wymagają bezpiecznego kontekstu. Po instalacji wszystko musi działać bez internetu: żadnych CDN-ów, fontów ani modeli pobieranych w trakcie grania.

**Dwa okna:**

- **Wyjście** (`/output`): pełny ekran na TV. Tutaj działa wszystko, co krytyczne: kamera, audio, MIDI i rysowanie.
- **Panel** (`/`): podgląd stanu i ustawienia na laptopie. Rozmawia z wyjściem przez `BroadcastChannel`.

Powód: Chrome usypia okna zasłonięte. Panel będzie schowany za rekordboxem, a okno wyjścia pozostanie widoczne na TV. Zamknięcie panelu nie może niczego zatrzymać.

**Przepływ:**

```text
kamera ──► ruch / maska ─────────────┐
audio  ──► pasma, uderzenia, faza ───┼─► parametry ─► efekt ─► wykończenie ─► TV
MIDI   ──► gałki, przyciski, fadery ─┘
```

**Struktura:**

```text
src/
  input/     camera.ts  audio.ts  midi.ts  demo.ts
  analysis/  bands.ts  beat.ts  sections.ts  motion.ts
  control/   params.ts  mapping.ts  mixer.ts  presets.ts
  render/    gl.ts  pipeline.ts  quality.ts
  effects/   fluid/  fire/  echo-grid/
  ui/        panel.ts  output.ts
```

**Wspólny interfejs efektu**, żeby dokładać kolejne bez ruszania reszty:

```ts
interface Effect {
  id: string;
  name: string;                 // nazwa po polsku w panelu
  params: ParamDef[];           // id, etykieta, min, max, domyślna
  init(gl: WebGL2RenderingContext, size: Size): void;
  update(input: FrameInput, dt: number): void;
  render(target: WebGLFramebuffer | null): void;
  resize(size: Size): void;
  dispose(): void;
}
```

`FrameInput` zawiera: teksturę kamery, teksturę ruchu, maskę osoby (gdy istnieje), cechy dźwięku, fazę beatu, sekcję utworu i wartości parametrów.

Ruch licz z `dt`, a nie z liczby klatek. Ogranicz `dt` do 1/20 s, żeby przycięcie nie rozsadziło symulacji.

## 6. Wejścia

### 6.1 Kamera

- Wybór urządzenia z listy i zapamiętanie wyboru. Domyślnie prośba o 1280×720 i 30 kl./s.
- Lustrzane odbicie, obrót o 90/180/270 stopni, kadrowanie, jasność i kontrast.
- Po odłączeniu kamery obraz gra dalej na ostatniej klatce lub abstrakcyjnie. Po powrocie łączy się sam.
- Ostrzeż w panelu, gdy obraz jest zbyt ciemny.
- Kamera może widzieć własny obraz na ekranie za mną. Dodaj ręczną maskę: prostokąt obszaru, który bierzemy pod uwagę.

### 6.2 Dźwięk

- Wybór wejścia. **Wyłącz** `echoCancellation`, `noiseSuppression` i `autoGainControl`. Inaczej przeglądarka zniekształci muzykę.
- Nigdy nie odtwarzaj wejścia na głośnikach.
- `AnalyserNode` z FFT 2048 i `smoothingTimeConstant = 0`. Wygładzanie rób samodzielnie, z osobnym czasem narastania i opadania.
- Pasma startowe: bas 20–150 Hz, środek 150–2500 Hz, góra 2,5–12 kHz.
- Automatyczna kalibracja poziomu w oknie około 10 s, ale z progiem ciszy, żeby szum w pauzie nie udawał muzyki.
- Wykrywanie uderzeń z przyrostu energii basu. BPM w zakresie 80–180, stabilizowane w czasie. Dodaj przycisk „nabij tempo” i korektę ×2 / ÷2.
- Gdy pewność BPM jest niska, używaj samej obwiedni basu zamiast błędnej siatki.

### 6.3 MIDI

- Web MIDI bez SysEx. **Niczego nie wysyłaj do kontrolera**, żeby nie zepsuć diod i pracy rekordboxa.
- Rozpoznawaj Note On/Off i Control Change. Note On z velocity 0 traktuj jak Note Off.
- Obsłuż wartości 14-bitowe: CC 0–31 jako część starsza i CC 32–63 jako młodsza. Potwierdź na żywo, które gałki tak działają.
- Ignoruj strumień z talerzy jog, chyba że sam go przypiszę.
- Po starcie pozycje gałek są nieznane, dopóki ich nie ruszę. Przyjmij wartości neutralne (EQ i filtr na środku) i oznacz je w panelu jako „jeszcze nieznane”. Dodaj krótką instrukcję: „porusz raz każdą gałką i faderem”.
- Kontroler odłączony i podłączony ponownie ma działać bez odświeżania.

**Tryb przypisywania:** klikam parametr, panel pulsuje, ruszam gałką, gotowe. Przypisanie da się odwrócić, zmienić zakres, wybrać „środek = zero” i usunąć. Gdy naraz ruszają się dwie kontrolki, wybierz tę z większą zmianą i pokaż, co wykryto.

### 6.4 Co naprawdę słychać (ważne)

Na FLX10 są 4 kanały. Skręcenie basu na kanale, którego nie słychać, **nie może** zmieniać obrazu.

Dla każdego kanału policz słyszalność: `fader kanału × udział crossfadera`, z uwzględnieniem przypisania kanału do A, B lub THRU. Następnie:

```text
ścięcie_basu = suma(słyszalność × ścięcie_low) / suma(słyszalność)
```

Tak samo dla środka, góry i filtra. Gdy nic nie jest słyszalne, wynik wynosi 0.

MIDI mówi, **co zamierzam**, a audio, **co słychać**. MIDI steruje charakterem efektu natychmiast, audio jego energią. Nie sumuj obu sygnałów w jednym parametrze, bo ścięcie basu zadziała podwójnie.

### 6.5 Tryb demo i symulacja FX

Całość musi dać się uruchomić bez sprzętu: animowana postać zamiast kamery, wbudowany prosty beat z intro, build-upem i dropem oraz wirtualne gałki w panelu. Beat ma trafiać do analizy, a odsłuch ma być domyślnie wyłączony. Dodaj też wirtualny mikrofon (nagrany lub syntetyczny głos), wirtualną sekcję Beat FX i suwak tempa. Używaj tego trybu do własnych testów przed oddaniem mi wersji.

### 6.6 Mikrofon

Mikrofon jest wpięty do FLX10. Według instrukcji VirtualDJ trafia sprzętowo prosto na master i **nie jest osobnym wejściem USB**. Może być słyszalny w kanale nagrywania, ale zmieszany z muzyką. Potwierdź to w iteracji 0: nagraj po 10 s z każdego kanału wejściowego FLX10, najpierw z samą muzyką, potem z samym głosem.

Zaimplementuj źródła mikrofonu w tej kolejności i pozwól wybrać je w panelu:

1. **Osobne wejście (docelowo, najlepsze).** Sygnał mikrofonu rozdzielony: jedna gałąź do FLX10, druga do małego interfejsu USB. Aplikacja otwiera wtedy dwa wejścia audio naraz: muzykę i mikrofon. Waveform pokazuje sam głos.
2. **Mix z bramką (na start, bez zakupów).** Bierzemy sygnał master z mikrofonem i pokazujemy waveform tylko wtedy, gdy mikrofon jest włączony. Pasmo ograniczone do około 150–4000 Hz. Od poziomu odejmij średnią z chwili przed włączeniem mikrofonu. Muzyka nadal będzie częściowo poruszać linią, najmniej przy włączonym Talkover. Napisz to uczciwie w panelu.
3. **Mikrofon Maca.** Tylko do testów w domu, bo zbiera też głośniki.

Włączenie rozpoznawaj z MIDI (przycisk mikrofonu lub Talkover). Jeśli nie wysyła MIDI, użyj bramki poziomu na osobnym wejściu albo klawisza `M` i dowolnego pada. Bramka: szybkie otwarcie (około 10 ms), podtrzymanie 400 ms, łagodne zamknięcie, żeby linia nie migała między słowami.

### 6.7 Tempo i faza beatu

Beat FX i obraz muszą trzymać się BPM **aktualnie granego** kawałka, także gdy ruszam suwakiem tempa. Jedno źródło prawdy, moduł `clock.ts`, który podaje BPM, fazę i pewność. Kolejność źródeł:

1. **Ableton Link**, jeśli test z części 4 wypadnie dobrze. Przeglądarka nie obsługuje Link, więc potrzebny jest mały lokalny łącznik Link → WebSocket na `127.0.0.1`. Sprawdź, czy włączenie Link nie zmienia zachowania SYNC podczas mojego grania.
2. **Phasepatch** (iteracja 6), bo podaje tempo mastera i poszczególnych decków.
3. **Analiza dźwięku**, działa zawsze i jest wariantem startowym.
4. **Nabijanie** klawiszem `T` lub padem, gdy reszta się myli.

Zasady:

- Ruch suwaka TEMPO słyszalnego decku (z MIDI) to sygnał, że BPM się zmienia. Na chwilę przyspiesz śledzenie tempa. Nie wyliczaj BPM z samego suwaka, bo MIDI nie zdradza BPM utworu ani zakresu suwaka.
- Przy miksowaniu dwóch utworów prowadzi ten głośniejszy. Zmiana prowadzącego dopiero po 2 taktach przewagi.
- Zmianę BPM wprowadzaj płynnie, bez skoku fazy. Efekty licz z fazy beatu, nigdy z zapamiętanych milisekund. Echo ma się rozciągać razem z utworem.
- Gdy pewność spada, trzymaj ostatnie tempo do 8 taktów.

### 6.8 Stemy

Komputer dostaje zwykle gotowy miks, a nie osobne ślady Drums, Vocal i Instrumental. Stan stemów bierzemy więc z **przycisków (MIDI)**, a energię z **dźwięku**. Nie uruchamiaj własnego rozdzielania na stemy: rekordbox już to robi, a drugi taki proces obciążyłby laptop i dodał opóźnienie.

- Dla każdego z 4 decków trzymaj trzy stany: `drums`, `vocal`, `inst`.
- Poziom warstwy w obrazie to stan stemu ważony słyszalnością decku (6.4). Dzięki temu działa typowy mash-up: wokal z decku 1 na instrumentalu z decku 2.

```text
wokal = max po deckach(słyszalność × vocal_włączony)
```

Tak samo licz bębny i instrumental. Używaj `max`, bo dwa grające decki nie mają podwajać warstwy.

- **Stan może się rozjechać**, jeśli przycisk wysyła tylko „naciśnięto” albo kliknę stem myszką w rekordboxie. Pokazuj w panelu stan każdego decku (`D V I`), pozwól poprawić go jednym kliknięciem i dodaj przypisywalny przycisk „wszystkie stemy włączone”.
- Po załadowaniu utworu ustaw stan zgodnie z wynikiem testu 10.
- Stem włączony nie znaczy, że coś w nim gra. Warstwa wokalu bez śpiewu ma być spokojna: jej ruch bierz z pasma około 200–4000 Hz, a gdy gra sam wokal, z całego sygnału. To przybliżenie, bo inne instrumenty też są w tym paśmie.

## 7. Mapowanie startowe

| Co robię | Co się dzieje |
|---|---|
| Ścinam bas | sylwetka traci ciężar, unosi się i rozpływa |
| Przywracam bas | wszystko opada i zbiera się z uderzeniem |
| Ścinam środek | znikają szczegóły twarzy i ciała, zostaje kontur |
| Ścinam górę | obraz mięknie i ciemnieje, znikają iskry |
| Filtr w lewo (LPF) | obraz zwęża się i zanurza, kolory zimne |
| Filtr w prawo (HPF) | obraz się rozrzedza, cienkie jasne linie |
| Beat FX włączony | dochodzą powielenia w tempie |
| Beat FX depth | liczba i siła powieleń |
| Crossfader / zmiana kanału | płynne przejście między paletami kolorów |
| Mikrofon włączony | czerwony waveform przez całą szerokość, reszta obrazu przygasa (8.5) |

Środek gałki to brak efektu, z małą martwą strefą. Wszystko jest do zmiany w panelu.

### 7.1 Stemy jako trzy warstwy obrazu

| Stem | Warstwa | Gdy go wyłączę | Gdy wróci |
|---|---|---|---|
| **Drums** | rytm: geometria, uderzenia, cięcia, impuls na stopę | obraz przestaje uderzać i płynie | mocne wejście na najbliższym uderzeniu |
| **Vocal** | człowiek: moja sylwetka i świetliste kontury | znikam, zostaje abstrakcja | wyłaniam się z tła |
| **Instrumental** | przestrzeń: kolor, płyn, tekstura tła | tło gaśnie do czerni | kolor rozlewa się od środka |

**Kombinacje, które mają być od razu rozpoznawalne:**

| Co słychać | Co widać |
|---|---|
| sam wokal (acapella) | tylko moja świecąca sylwetka na czerni |
| same bębny | surowa geometria w rytmie, niemal bez koloru |
| sam instrumental | miękkie, płynące tło bez uderzeń |
| bębny + instrumental | pełny wizual bez mojej sylwetki |
| wokal + instrumental | ja zanurzony w płynie, bez uderzeń |
| wokal z jednego decku, reszta z drugiego | moja sylwetka w palecie pierwszego decku, tło w palecie drugiego |

- **Szybkie cięcia stemami** mają działać jak instrument: reakcja od razu, wygaszanie około 100–200 ms. Nie czekaj na beat przy wyłączaniu. Przy włączaniu warstwa pojawia się od razu, a dopiero jej akcent trafia na uderzenie.
- **Kolory:** każdy deck ma własną paletę. Czerwień jest zarezerwowana dla mikrofonu (8.5), więc wokal z utworu jest np. złoty lub turkusowy. Widz ma odróżniać mój głos od wokalu z kawałka.
- **Beat FX na wybranym stemie:** jeśli FX PART SELECT wskazuje tylko wokal, Echo powiela tylko sylwetkę. Jeśli bębny, Trans tnie tylko geometrię. Przy wszystkich stemach efekt obejmuje cały obraz.
- **Stemy a EQ:** stem decyduje, czy warstwa istnieje, EQ zmienia jej charakter.
- **Ściemnianie i cięcia stemami** też podlegają limitowi błysków z części 10.

**Preset „House”** (domyślny): ciepłe palety, płynny ruch, impuls na każdą stopę, akcent na 1 w takcie, zmiany sceny co 16 lub 32 takty, dużo miejsca na grę stemami.

### 7.2 Beat FX, których naprawdę używam

Każdy Beat FX ma własny, rozpoznawalny odpowiednik nakładany na aktywny wizual. Siłą steruje LEVEL/DEPTH.

| Beat FX | Moje ustawienia | Odpowiednik w obrazie |
|---|---|---|
| **Reverb** | 25%, 50% | obraz zostawia długą, miękką mgłę i oddala się w głąb; 50% to dłuższy ogon niż 25% |
| **Echo** | 3/4, 1, 2 beaty | kolejne kopie obrazu odchodzą na zewnątrz dokładnie co 3/4, 1 lub 2 beaty, każda słabsza |
| **Trans** | 1/4, 1/2, 1 beat | obraz tnie się na pasy, które przeskakują w rytmie bramki |
| **Phaser** | 32 beaty | tęczowe pasma i rozszczepienie kolorów przepływają powoli, pełny cykl w 32 beaty |
| **Flanger** | 32 beaty | fala zgięcia przechodzi przez ekran jak przez wodę, pełny cykl w 32 beaty |

Przeliczenie do testów: `czas = beaty × 60 / BPM`. Przy 128 BPM: 1/4 to 117 ms, 1/2 to 234 ms, 3/4 to 352 ms, 1 to 469 ms, 2 to 938 ms, 32 to 15 s.

- **Reverb ma procenty, nie beaty.** Traktuj wartość jako długość ogona, bez synchronizacji.
- **Phaser i Flanger:** 32 beaty to 8 taktów. Startuj cykl w chwili włączenia. Prawdziwej fazy efektu w rekordboxie nie znamy, więc długość będzie zgodna, a punkt startu przybliżony.
- **Trans nie może migać całym ekranem.** Przy 128 BPM bramka 1/4 to ponad 8 zmian na sekundę, a 1/2 ponad 4, czyli więcej niż limit z części 10. Rób go przesunięciem i cięciem pasów przy stałej średniej jasności, nie czernią i bielą.
- **Wyłączenie FX:** ogon Reverbu i Echa wybrzmiewa. Trans, Phaser i Flanger wygaszają się w ciągu około 1/2 beatu.
- **Cel FX:** jeśli MIDI podaje kanał, a jest on niesłyszalny, obraz nie reaguje. Dla MASTER reaguje zawsze. Dla MIC efekt nakłada się na waveform.

**Pułapka: aktualna wartość beatów.** Przyciski BEAT ◄ ► prawdopodobnie mówią tylko „mniej” lub „więcej”, a nie „teraz jest 3/4”. Dlatego:

- pamiętaj osobno ostatnią wartość każdego efektu i licz naciśnięcia,
- pokazuj w panelu dużym drukiem, co system myśli, np. `ECHO 3/4`,
- pozwól poprawić wartość jednym kliknięciem i dodaj przed setem krok „ustaw zgodnie z kontrolerem”,
- wartości startowe: Reverb 50%, Echo 1, Trans 1/2, Phaser 32, Flanger 32.

## 8. Efekty

Stwórz własne efekty w podobnym klimacie do paczki z linku https://rexaffects.gumroad.com/l/jlmvsp. Nie kopiuj kodu, nazw, grafik ani presetów tych wtyczek.

**Warstwy:** każdy efekt rysuje się jako trzy niezależne warstwy z części 7.1 (rytm, człowiek, przestrzeń), łączone na końcu. Uwzględnij to od iteracji 1, nawet jeśli wszystkie są wtedy stale włączone. Dopisanie tego później oznaczałoby przebudowę efektów.

**Zasada wspólna:** to pokaz dla ludzi. Każdy efekt żyje sam z muzyki, a mój ruch go wzmacnia. Każdy ma suwak „ile mnie widać” (0–100%, domyślnie 35%). Co jakiś czas, np. w breaku, mogę wyłonić się wyraźniej.

**Ruch:** licz przepływ optyczny na GPU w małej rozdzielczości (około 160×90), z progiem szumu i wygładzaniem w czasie. Zwykła różnica klatek jest dobra jako pierwszy krok, ale nie daje kierunku.

### 8.1 Płyn

Moje ruchy mieszają ciecz, która bierze kolory z obrazu kamery.

- Symulacja: adwekcja semi-Lagrange'a, projekcja ciśnienia (start: 20 iteracji Jacobiego), wirowość.
- Rozdzielczość startowa: prędkość około 192×108, barwnik około 960×540.
- Tekstury half-float. Sprawdź dostępne rozszerzenia i przygotuj wariant zapasowy.
- Bas: siła wtrysku i „kopnięcie” na zewnątrz. Góra: drobne wiry. Ścięcie basu: mniejsza lepkość i unoszenie.
- Drop: jednorazowa fala od środka sylwetki.
- Parametry: lepkość, zanikanie, wirowość, siła ruchu, ile mnie widać, paleta.

### 8.2 Ogień

Szybki ruch rąk zapala płomienie.

- Bufor ciepła zasilany ruchem, unoszenie do góry, szum wirowy, stygnięcie, paleta od czerni przez czerwień i pomarańcz do bieli.
- Minimum trzy palety: klasyczna, niebieska, kwasowa zieleń.
- Bas: wysokość płomieni. Góra: iskry. Drop: wybuch z całej sylwetki.
- Gdy stoję spokojnie, zostaje delikatny żar na konturze, a nie czarny ekran.
- Parametry: czułość ruchu, wysokość, stygnięcie, turbulencja, iskry, paleta.

### 8.3 Siatka echo

Ekran dzieli się na kafelki, a każdy pokazuje mnie z innego momentu.

- Bufor klatek jako `TEXTURE_2D_ARRAY`: 480×270, 120 klatek, RGBA8, czyli około 62 MB. Przy 30 kl./s to 4 sekundy.
- Opóźnienia w ułamkach beatu (1/4, 1/2, 1, 2), nie w sekundach. Gdy opóźnienie przekracza bufor, skróć je do pełnego podziału.
- Układy: 1×1, 2×2, 3×3, 4×4. Zmiana tylko na uderzeniu.
- Beat FX zwiększa liczbę kafelków. Bas powiększa kafelek, na który przypada uderzenie.
- Parametry: układ, podział, zanikanie kolorów, odstępy, losowość kolejności.

### 8.4 Wykończenie wspólne

Delikatna poświata, kontrast, nasycenie, winieta i ziarno. Zawsze jako ostatni krok i z limitem jasności.

### 8.5 Czerwony waveform mikrofonu

Nakładka na dowolny efekt, a nie osobna scena.

- Pozioma linia przez całą szerokość na wysokości około 60% ekranu. Rysuje prawdziwy kształt fali głosu, a nie losowe słupki.
- **Natężenie głosu** steruje wysokością fali, grubością linii i poświatą. Szept to cienka, drżąca linia, krzyk to fala na około 40% wysokości ekranu.
- Kolor: czerwień z jaśniejszym, prawie białym rdzeniem i ciemnoczerwoną poświatą. Do tego 2–3 słabsze, opóźnione kopie linii, żeby miała głębię.
- Reakcja: narastanie około 20 ms, opadanie około 200 ms. Fala stabilizowana na przejściu przez zero, żeby nie skakała.
- Wejście: linia rozwija się od środka w około 300 ms. Wyjście: spłaszcza się i znika.
- Tło przygasa do około 40%, a bas nadal lekko nim porusza.
- Bez pulsowania dużych czerwonych płaszczyzn (część 10). Rośnie kształt, a nie migająca jasność.
- Warianty do wyboru: linia, lustrzana fala góra/dół, okrąg wokół mojej sylwetki.
- Parametry: czułość, wysokość, grubość, poświata, pozycja, wariant, przygaszenie tła.

## 9. Build-up i drop

**Ze słuchu (iteracja 3).** Automat stanów: `GRANIE → BREAK → BUILD-UP → DROP → GRANIE`.

- BREAK: bas wyraźnie poniżej swojej średniej przez co najmniej 4 s.
- BUILD-UP: w trakcie braku basu rośnie góra lub gęstość uderzeń.
- DROP: gwałtowny powrót basu po BREAK lub BUILD-UP. Potem blokada na 8 s.
- **Nie myl ze mną:** jeśli bas zniknął, bo sam go ściąłem na słyszalnym kanale, to nie jest break. Powrót basu po moim ruchu to osobne zdarzenie „bass swap” z mniejszą reakcją. Tak samo ze stemami: wyłączenie stemu z bębnami lub basem to nie break, a jego powrót to osobne zdarzenie „powrót stemu” z reakcją z części 7.1.
- Progi widoczne w panelu, do tego przycisk „DROP teraz”, który mogę przypisać do pada.

**Z rekordboxa (iteracja 6, opcjonalnie).** Projekt Phasepatch (https://github.com/adityarathod/phasepatch) na macOS odczytuje pozycję, tempo i strukturę utworu z działającego rekordboxa i wysyła je przez OSC.

- Przeglądarka nie odbiera OSC, więc potrzebny będzie mały lokalny łącznik OSC → WebSocket, tylko na `127.0.0.1`.
- To nieoficjalne narzędzie i może przestać działać po aktualizacji rekordboxa. Zanim cokolwiek zainstalujesz, przeczytaj jego dokumentację, sprawdź zgodność z moją wersją i powiedz mi, jakich uprawnień wymaga. Poczekaj na moją zgodę.
- Gdy łącznik nie działa, system sam wraca do wykrywania ze słuchu.

## 10. Wymagania jakościowe

### Wydajność

- Wyjście 1920×1080. Cel 60 kl./s, minimum akceptowalne to stabilne 30.
- Trzy poziomy jakości z automatycznym obniżaniem, gdy średni czas klatki przez 3 s przekracza budżet. Podnoszenie wolne i ostrożne, żeby obraz nie pulsował jakością.
- Zero trzasków w rekordboxie. Jeśli wystąpią, najpierw zmniejsz symulację, potem limit klatek do 30.
- Bez wycieków pamięci: zwalniaj tekstury i nie twórz obiektów w każdej klatce.
- Opóźnienie dźwięk → obraz poniżej 100 ms. Pokaż w panelu części, które da się zmierzyć, i podaj mi sposób sprawdzenia całości nagraniem z drugiego telefonu.

### Niezawodność

- Obsłuż utratę kontekstu WebGL i odtwórz scenę.
- Blokada wygaszania ekranu (Screen Wake Lock).
- Błąd jednego efektu przełącza na inny. Na TV nigdy nie pokazują się komunikaty, kursor ani panel.
- Klawisz awaryjny `B`: natychmiast czarny ekran. `Spacja`: czysty obraz z kamery.

### Bezpieczeństwo widzów

Błyski mogą wywołać napad u osób z padaczką światłoczułą. Ogranicz pełnoekranowe błyski do maksymalnie 3 na sekundę, bez dużych migających powierzchni w nasyconej czerwieni. Limit działa zawsze, na samym końcu toru obrazu, i żaden preset go nie omija.

### Prywatność

Obraz i dźwięk zostają na laptopie. Bez nagrywania, analityki i wysyłania czegokolwiek.

### Klawisze

| Klawisz | Działanie |
|---|---|
| 1 / 2 / 3 | Płyn / Ogień / Siatka |
| F | pełny ekran |
| T | nabij tempo |
| D | DROP teraz |
| M | waveform mikrofonu włącz / wyłącz |
| B | czarny ekran |
| Spacja | czysta kamera |
| ← → | poprzedni / następny preset |

### Wygląd panelu

Ciemny, duże elementy, czytelny z metra w słabym świetle. Najważniejsze na górze: czy działa kamera, dźwięk i MIDI (zielone / czerwone), aktywny efekt, BPM, Beat FX z wartością (np. `ECHO 3/4`), stemy każdego decku, mikrofon, sekcja, klatki na sekundę. Suwaki niżej. Zaawansowane ustawienia schowane. Całość po polsku.

## 11. Iteracje

Każda kończy się czymś, co mogę uruchomić. Nie zaczynaj następnej bez mojej zgody.

### Iteracja 0: test sprzętu

**Pytanie:** czy założenia z części 4 są prawdziwe?

**Zakres:** jedna strona diagnostyczna bez efektów. Podgląd kamery z rozdzielczością i kl./s, wybór wejścia audio i słupki trzech pasm, lista komunikatów MIDI na żywo, przycisk „zapisz raport”. Kreator prowadzi mnie po kolei: „przekręć LOW na kanale 1”, „wyłącz VOCAL na decku 1”, „włącz mikrofon”, „wybierz ECHO”, „naciśnij BEAT ►” itd. i zapisuje, co przyszło. Osobny krok sprawdza, na których kanałach audio słychać mikrofon, a na których master.

**Mój test:** rekordbox gra, przechodzę kreatora, sprawdzam, czy kontroler nadal normalnie działa.

**Przechodzimy dalej, gdy:** mamy plik `midi-flx10.json` z realnymi numerami i wiemy, skąd bierzemy muzykę, mikrofon i BPM.

**Jeśli MIDI nie dociera do Chrome:** zatrzymaj się. Sprawdź po kolei inne porty MIDI, kolejność uruchamiania programów i mały lokalny łącznik CoreMIDI → WebSocket.

> **Polecenie:** Zrób iterację 0 z PROMPT_wizualizacje_DJ.md. Nie rób jeszcze żadnych efektów.

### Iteracja 1: pierwszy efekt „wow” (MVP)

**Pytanie:** czy w ogóle chcę na to patrzeć podczas grania?

**Zakres:** tylko Płyn. Kamera, reakcja na bas i górę, okno wyjścia na TV, panel z 6 suwakami, tryb demo, klawisze `F`, `B`, `Spacja`, limit błysków.

**Mój test:** 15 minut grania, nagranie telefonem, pokazanie jednej osobie bez tłumaczenia.

**Przechodzimy dalej, gdy:** chcę to zostawić włączone, widać mnie, bas wyraźnie porusza obrazem, brak trzasków.

**Jeśli nie zachwyca:** nie dokładaj funkcji. Zaproponuj trzy wyraźnie różne presety Płynu: subtelny, mocny i abstrakcyjny.

> **Polecenie:** Iteracja 0 zaliczona, raport jest w folderze. Zrób iterację 1. Najpierw sprawdź ją sam w trybie demo i pokaż mi zrzuty ekranu.

### Iteracja 2: ręce, stemy i głos sterują obrazem

**Pytanie:** czy widać związek między gałkami, głosem i obrazem?

**Zakres:** trzy kroki, każdy pokazany mi osobno. **2a:** tryb przypisywania MIDI, słyszalność kanałów z części 6.4, mapowanie EQ i filtra z części 7, zapis przypisań. **2b:** stemy i trzy warstwy obrazu (6.8 i 7.1) oraz preset „House”. **2c:** czerwony waveform mikrofonu (6.6 i 8.5) ze źródłem ustalonym w iteracji 0.

**Mój test:** ścinam bas na kanale, który słychać, i na takim, którego nie słychać. Robię normalne przejście z zamianą basu. Biorę dwa utwory house: wyłączam i włączam po kolei każdy stem, robię acapellę, potem wokal z decku 1 na instrumentalu z decku 2 i kilka szybkich cięć bębnami. Mówię szeptem, normalnie i głośno, z muzyką i bez. Druga osoba zgaduje, co kręcę.

**Przechodzimy dalej, gdy:** niesłyszalny kanał nic nie zmienia, druga osoba zauważa reakcję na bas i filtr, bez słuchu potrafi powiedzieć, czy gra sam wokal, same bębny czy całość, a waveform wyraźnie odróżnia szept od krzyku.

> **Polecenie:** Zrób iterację 2a i pokaż mi ją, potem 2b, na końcu 2c. Użyj numerów z midi-flx10.json. Dodaj testy automatyczne dla słyszalności kanałów i dla stemów z dwóch decków naraz.

### Iteracja 3: tempo, Beat FX i drop

**Pytanie:** czy obraz trafia w muzykę?

**Zakres:** dwa kroki. **3a:** wspólny zegar z części 6.7 i pięć Beat FX z części 7.2, także na wybranym stemie. **3b:** automat stanów z części 9, przycisk DROP, odróżnianie breaku od mojego ścięcia basu.

**Mój test:** 5 znanych mi utworów. Dla każdego zapisuję: dropy trafione, przegapione, fałszywe. Osobno: Echo 3/4, 1 i 2, Trans 1/4, 1/2 i 1, Phaser i Flanger 32, a przy włączonym Echu zmieniam tempo o kilka procent.

**Przechodzimy dalej, gdy:** co najmniej 4 z 5 głównych dropów są trafione i jest najwyżej 1 fałszywy na utwór. Kopie w Echu nie rozjeżdżają się z muzyką przez 16 taktów, a po zmianie tempa wracają w rytm w ciągu 2 taktów.

> **Polecenie:** Zrób iterację 3a i pokaż mi ją, potem 3b. Napisz testy automatyczne przeliczania beatów na czas przy zmiennym BPM. Dodaj w panelu dziennik zdarzeń z czasem, żebym mógł Ci wkleić, co system wykrył i kiedy.

### Iteracja 4: Ogień i Siatka echo

**Pytanie:** czy mam dość różnorodności na cały set?

**Zakres:** dwa nowe efekty, płynne przejścia na uderzeniu, presety z zapisem i eksportem do pliku, automatyczna zmiana co 16/32/64 takty z opcją blokady.

**Mój test:** 45 minut bez dotykania laptopa.

**Przechodzimy dalej, gdy:** nic się nie zacięło i mam co najmniej 5 presetów, których naprawdę użyję.

> **Polecenie:** Zrób iterację 4. Najpierw Ogień, pokaż mi go, potem Siatka echo.

### Iteracja 5: wycięcie mnie z tła (opcjonalna)

**Pytanie:** czy oddzielenie mnie od pokoju poprawia efekt na tyle, by było warte mocy laptopa?

**Zakres:** lokalna segmentacja osoby (np. MediaPipe z modelem zapisanym w projekcie), wygładzona maska, osobny efekt dla mnie i dla tła, waveform w kształcie okręgu wokół sylwetki.

**Mój test:** ta sama muzyka z maską i bez, najlepiej wieczorem w prawdziwym świetle.

**Przechodzimy dalej, gdy:** krawędzie nie migoczą i nadal mamy stabilne 30 kl./s lub więcej. Jeśli nie, maska zostaje opcją domyślnie wyłączoną.

> **Polecenie:** Zrób iterację 5. Uruchamiaj segmentację rzadziej niż rysowanie i zmierz koszt przed i po.

### Iteracja 6: struktura z rekordboxa (opcjonalna)

**Pytanie:** czy odliczanie do dropu jest wyraźnie lepsze niż wykrywanie ze słuchu?

**Zakres:** integracja z Phasepatch według części 9. Napięcie w obrazie rośnie przed dropem, a uderzenie trafia w punkt.

**Mój test:** te same 5 utworów co w iteracji 3.

**Przechodzimy dalej, gdy:** różnica jest widoczna i nic nie destabilizuje rekordboxa. W przeciwnym razie usuwamy to bez żalu.

> **Polecenie:** Przygotuj iterację 6. Najpierw samo sprawdzenie zgodności i ryzyk, bez instalowania. Poczekaj na moją zgodę.

### Iteracja 7: gotowe na imprezę

**Pytanie:** czy zaufam temu przy ludziach?

**Zakres:** uruchamianie jednym kliknięciem, lista kontrolna przed setem, GoPro, korekcja geometrii obrazu (4 narożniki), tryb „drzewa” z wysokim kontrastem i grubymi kształtami na czarnym tle, powrót do ostatniego stanu po awarii.

**Mój test:** 2 godziny pełnego setu na zasilaczu. W trakcie odłączam kamerę, kontroler i HDMI. Kontroler odłączam tylko w próbie domowej.

**Gotowe, gdy:** brak trzasków, brak ręcznych restartów, klatki po 2 godzinach podobne jak na początku.

> **Polecenie:** Zrób iterację 7. Zacznij od testu wytrzymałości i pokaż mi wykres klatek i pamięci.

### Trzy kierunki po MVP

Po iteracji 1 wybieram jeden i zmieniamy kolejność:

| Kierunek | Kiedy wybrać | Kolejność |
|---|---|---|
| **Pokaz** (mój wybór) | ludzie mają oglądać wizuale, a moje ruchy je napędzają | 2 → 3 → 4 → 7 |
| **Instrument** | chcę dokładnie grać obrazem | 2 → 3 → 6 → 4 → 7 |
| **Ja na scenie** | najważniejsza jest moja sylwetka | 5 → 2 → 4 → 7 |

Domyślnie: Pokaz. Jeśli zmienię zdanie po MVP, powiem.

## 12. Formularz po teście

```text
Iteracja:
Muzyka / utwory:
Światło i kamera:
Co było najlepsze (z czasem lub nazwą efektu):
Co przeszkadzało:
Czy było mnie widać: za mało / dobrze / za dużo
Reakcja na bas: za słaba / dobra / za mocna
Beat FX (który, ile beatów, w rytmie czy nie):
Stemy (który, co było nie tak):
Mikrofon: za słabo / dobrze / za mocno
Opóźnienie: niewidoczne / lekkie / przeszkadza
Trzaski w dźwięku: tak / nie
Klatki na sekundę (z panelu):
Zmień jedną rzecz:
```

Gdy dostajesz ode mnie opis typu „za nerwowe” albo „za mało mnie”:

1. powiedz, który parametr to powoduje,
2. zmień najwyżej 1–3 rzeczy naraz,
3. zachowaj poprzednią wersję jako preset, żebym mógł porównać.

## 13. Definicja ukończenia iteracji

- Zakres zrobiony i nic ponad niego.
- Projekt buduje się bez błędów, a logika (pasma, MIDI, słyszalność, sekcje) ma testy automatyczne.
- Sprawdzone w trybie demo, ze zrzutami ekranu i bez błędów w konsoli.
- `README.md` po polsku: uruchomienie, zatrzymanie, najczęstsze problemy.
- Podsumowanie dla mnie: co działa, czego nie dało się sprawdzić bez sprzętu, co mam przetestować.

Zacznij od iteracji 0.
