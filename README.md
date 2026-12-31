# Wizualizacje na żywo do setu DJ

Są tu dwie strony. Każda to jeden plik, bez instalacji i bez internetu:

| Plik | Do czego |
|---|---|
| `wizualizacje.html` | wizualizacje i panel sterowania. Działa też bez FLX10 |
| `test-sprzetu.html` | **iteracja 0**: sprawdza kamerę, dźwięk i kontroler DDJ-FLX10 |

Pełny plan: `PROMPT_wizualizacje_DJ.md`.

## Uruchomienie

Najprościej otworzyć w Chrome adres https://piterlap.github.io/rekordbox-visuals/. Chrome zapamięta tam zgody na kamerę i dźwięk, a wycięcie z tła działa tylko tam. Plik na dysku przydaje się bez internetu:

1. Kliknij plik `wizualizacje.html` prawym przyciskiem i wybierz „Otwórz w programie”, potem **Google Chrome**.
2. Kliknij „Otwórz okno obrazu”. W nowym oknie zezwól na kamerę i mikrofon.
3. Żeby zobaczyć obraz bez kamery i muzyki, kliknij w panelu „Demo bez sprzętu”.
4. Przeciągnij okno obrazu na TV, kliknij je i naciśnij `F`.

Bez FLX10 wybierz w panelu mikrofon Maca i puść muzykę z głośników.

**Zatrzymanie:** zamknij okno obrazu. Zamknięcie samego panelu niczego nie zatrzymuje. Ustawienia zapisują się same.

| Klawisz | Działanie |
|---|---|
| `F` | pełny ekran (tylko w oknie obrazu) |
| `B` | czarny ekran i powrót |
| `M` | czerwona fala mikrofonu: włącz i wyłącz |
| Spacja | czysty obraz z kamery i powrót |
| `T` | nabij tempo w rytm (co najmniej 3 razy) |
| `D` | drop teraz |
| ← → | poprzedni i następny preset |

## Efekty

| Klawisz | Efekt | Co robi |
|---|---|---|
| 1 | Płyn | ręce mieszają kolorową ciecz |
| 2 | Ogień | szybki ruch zapala płomienie |
| 3 | Siatka echo | kafelki pokazują Cię z różnych momentów |
| 4 | Smugi | zostawiasz za sobą opóźnione, rozmyte kopie |
| 5 | Bóstwa | psychodeliczne twarze i żywe liście, najlepsze na drzewa |

Każdy efekt ma własne suwaki w panelu, w części „Efekt”. Tam też włączysz automatyczną zmianę co 16, 32 lub 64 takty.

## Jak mnie narysować

Tu wybierasz, co efekty dostają zamiast zwykłego obrazu z kamery: Kontury, Neon, Sylwetka, Termowizja, Plakat lub Kropki. „Naturalny” wraca do zwykłego obrazu. Suwak zmienia grubość linii i kropek. Klawisz Spacja zawsze pokazuje prawdziwy obraz z kamery.

## Presety

Preset to efekt z ustawieniami suwaków. Osiem jest gotowych. Ustaw obraz po swojemu, wpisz nazwę i kliknij „Zapisz obecny wygląd”. „Zapisz do pliku” robi kopię, którą wczytasz na innym komputerze.

## Tempo, Beat FX i drop

- Tempo liczy się samo ze stopy. Gdy się myli, nabij je klawiszem `T` albo użyj „× 2” i „÷ 2”. „Słuchaj sam” wraca do automatu.
- Beat FX w panelu ustaw przed setem tak samo jak na kontrolerze (efekt, liczba beatów, CH SELECT). Kontroler mówi tylko „mniej” albo „więcej”, więc program liczy naciśnięcia.
- Break, build-up i drop program rozpoznaje ze słuchu. `D` wymusza drop.
- Po teście otwórz „Dziennik zdarzeń” i kliknij „Kopiuj dziennik”.

## Przed setem

Otwórz w panelu „Lista przed setem”. Część punktów sprawdza się sama. „Płynność i pamięć przez cały set” pokazuje, czy obraz nie zwalnia w ciągu wieczoru.

## Projektor i drzewa

1. Ustaw projektor i otwórz okno obrazu na pełnym ekranie. Wybierz efekt Bóstwa.
2. W panelu, w części „Projektor i drzewa”, włącz „Tryb drzewa”.
3. „Narożniki obrazu”: przeciągnij kropki, jeśli obraz jest krzywy.
4. „Zgaś poza drzewami”: zamaluj niebo, ściany i ludzi.
5. „Przesuń twarze”: przeciągnij każdą twarz na jej drzewo.

Wszystko się zapisuje. Najlepiej działa na jasnych pniach i gęstych koronach, gdy jest naprawdę ciemno. Nie świeć ludziom w oczy.

## Na telefonie

Adres: https://piterlap.github.io/rekordbox-visuals/

Na telefonie obraz jest u góry, a ustawienia pod nim. Dotknij obrazu, żeby ruszył dźwięk demo. Przyciski pod obrazem włączają przednią lub tylną kamerę i mikrofon telefonu. Obraz i dźwięk nie opuszczają telefonu. „Tylko obraz” chowa ustawienia, a dotknięcie je przywraca. To podgląd: do setu służy komputer z Chrome.

Strona dla GitHub Pages leży w folderze `docs`. Po zmianach w kodzie odświeża ją `npm run pages`.

## Mikser i stemy

Bez kontrolera ruszaj suwakami w panelu, w części „Mikser i stemy”. W trybie demo sztuczny utwór reaguje na nie tak jak w prawdziwym mikserze.

Z FLX10:

1. Kliknij „Połącz kontroler” i w oknie obrazu zezwól na MIDI.
2. Kliknij „Wczytaj raport z testu” i wybierz `midi-flx10.json`. Bez raportu kliknij „Przypisz gałki”, potem kontrolkę w panelu, i rusz ją na FLX10.
3. Porusz raz każdą gałką i faderem. Dopóki tego nie zrobisz, przy nazwie widać „?”.
4. Gdy stan stemów w panelu nie zgadza się z rekordboxem, kliknij literę D, V lub I albo „Włącz wszystkie stemy”.

## Mikrofon

Fala pojawia się tylko wtedy, gdy mikrofon jest włączony (`M`, przycisk w panelu lub przełącznik FLX10) i słychać głos.

| Skąd brać głos | Kiedy |
|---|---|
| Z muzyki | mikrofon wpięty do FLX10; muzyka też trochę porusza falą, najmniej przy TALKOVER |
| Osobne wejście | najlepiej: sygnał mikrofonu rozdzielony do małego interfejsu USB |
| Mikrofon Maca | tylko do testów w domu, bo zbiera też głośniki |

## Najczęstsze problemy

| Problem | Co zrobić |
|---|---|
| Chrome nie widzi kamery lub dźwięku | Ustawienia systemowe → Prywatność i ochrona → Kamera i Mikrofon → włącz Google Chrome, potem uruchom Chrome ponownie |
| Nie ma iPhone’a na liście | To samo konto Apple na obu urządzeniach, Wi-Fi i Bluetooth włączone, iPhone zablokowany i blisko Maca |
| Chrome pyta o kamerę przy każdym otwarciu | Tak działa strona otwarta z pliku. Zezwól ponownie |
| Obraz staje, gdy zasłonię okno | Chrome usypia zasłonięte okna. Okno obrazu musi być widoczne, najlepiej na TV |
| Trzaski w rekordboxie | Ustawienia zaawansowane → Jakość obrazu → lekka |
| Kamera widzi TV za mną | Ustawienia zaawansowane → „Pomiń obraz z lewej / z prawej…” |
| Kontroler milczy (test sprzętu) | Postępuj według listy, którą pokaże strona |

## Opóźnienie dźwięk → obraz

Panel pokazuje tylko część, którą da się zmierzyć. Całość sprawdzisz drugim telefonem: nagraj TV w zwolnionym tempie razem z klaśnięciem przy mikrofonie i policz klatki od klaśnięcia do fali na ekranie.

## Bezpieczeństwo i prywatność

- Ostatni krok obrazu pilnuje, żeby duże powierzchnie nie błyskały częściej niż 3 razy na sekundę. Nie da się go wyłączyć.
- Obraz i dźwięk nie są nagrywane ani wysyłane.

## Dla programisty

`npm install`, potem `npm run dev` (panel pod `/`, wyjście pod `/?output`, test sprzętu pod `/test-sprzetu.html`), `npm test`, `npm run build`. Wyjście ma adres `?output` zamiast `/output`, bo całość musi działać też jako jeden plik z dysku. Tryb demo: `/?output&demo`. Kontrola obrazu i limitu błysków w Chromium: `node test/visual/check.mjs <folder na zrzuty>`.
