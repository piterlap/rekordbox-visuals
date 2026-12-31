# Dziennik zmian

## Jak mnie narysować (2026-12-31)

- Na prośbę Piotrka obraz z kamery można przerobić, zanim trafi do efektów: Kontury, Neon, Sylwetka, Termowizja, Plakat albo Kropki. Smugi, kafelki, płyn i ogień dostają wtedy rysunek zamiast prawdziwej twarzy.
- W Smugach kopie są z samych linii i prześwitują przez siebie.
- Wybór rysunku włącza też wycięcie z tła, żeby nie rysować pokoju. Można je wyłączyć.
- Własne presety zapamiętują wybrany rysunek. Gotowe go nie zmieniają.

### Czeka na test

Prawdziwa kamera i światło, płynność na iPhonie. Sprawdzone na zdjęciu człowieka poruszanym na boki.

## Iteracja 5: wycięcie z tła (2026-12-31)

- „Wytnij mnie z tła” chowa pokój i ludzi za DJ-em. Działa z każdym efektem, a porusza obrazem wtedy tylko DJ. Domyślnie wyłączone.
- Liczy się na komputerze lub telefonie, w osobnym wątku, najwyżej 15 razy na sekundę. Obraz z kamery nigdzie nie wychodzi: nowa wersja biblioteki MediaPipe wysyła statystyki do Google, więc użyta jest starsza (0.10.21), która tego nie robi. Strona dodatkowo blokuje połączenia z obcymi adresami.
- Działa tylko z adresu internetowego, nie z pliku na dysku. Za pierwszym razem pobiera około 10 MB.

### Sprawdzone

Na zdjęciu człowieka: maska trafia w sylwetkę, jedna zajmuje około 7 ms na serwerze testowym. Przy wycinaniu strona łączyła się tylko z własnym adresem.

### Czeka na test

Prawdziwy ruch i światło, koszt na M3 i iPhonie, migotanie krawędzi.

## Iteracja 7: gotowe na imprezę (2026-12-31)

- Lista przed setem: osiem punktów sprawdza się samo (kamera, bas, tempo, kontroler, pełny ekran, klatki, zasilacz), sześć odhacza się ręcznie.
- Wykres płynności i pamięci przez cały set, z oceną, czy coś słabnie.
- Przy podłączonym TV okno obrazu otwiera się od razu na nim (Chrome zapyta o zgodę).
- Narożniki obrazu i tryb drzewa są gotowe od wersji z Bóstwami. Powrót do ostatniego stanu i ponowne łączenie urządzeń działają od iteracji 1.

### Czeka na test

Dwie godziny setu na prawdziwym MacBooku, z odłączaniem kamery, kontrolera i HDMI. Tylko tam widać prawdziwą płynność.

## Iteracja 4, druga część: presety (2026-12-31)

- Osiem gotowych presetów, w tym „House”. Własne można zapisać, usunąć, wyeksportować do pliku i wczytać.
- Strzałki ← → przełączają presety, można je też przypisać do przycisków kontrolera.
- Preset zmienia tylko wygląd. Kamera, dźwięk i ustawienia projektora zostają.

## Iteracja 3: tempo, Beat FX, build-up i drop (2026-12-31)

- Jedno wspólne tempo dla wszystkich efektów, liczone ze słuchu. Można je nabić (T), podwoić albo zmniejszyć o połowę.
- Beat FX na obrazie: Reverb, Echo, Trans, Phaser i Flanger. Długości idą w beatach, tak jak na FLX10. Trans tnie obraz na paski zamiast gasić światło, więc nie błyska.
- Beat FX może działać na wybrane stemy albo na falę głosu (CH SELECT: MIC).
- Break, build-up i drop rozpoznawane ze słuchu. Własne wycięcie basu lub stemu nie liczy się jako break ani drop. Przycisk DROP (D) działa zawsze.
- Dziennik zdarzeń w panelu, do skopiowania po teście.

### Sprawdzone

Na muzyce demo granej w czasie rzeczywistym (118, 124 i 132 BPM) tempo trafia z dokładnością do 0,3 BPM, a break, build-up i drop są wykrywane w dobrym miejscu (`node test/visual/audio.mjs`).

### Czeka na test

Prawdziwe utwory, przyciski Beat FX na FLX10 i to, czy wartość beatów zgadza się z ekranem rekordboxa.

## Bóstwa i projektor na drzewa (2026-12-31)

- Bóstwa (pomysł Piotrka): od 1 do 5 psychodelicznych twarzy, które oddychają, mrugają i otwierają usta do muzyki, a w tle poruszają się świecące liście. Klawisz 5.
- Twarze przeciąga się na pnie. Miejsca poza drzewami można zamalować, a narożniki obrazu dopasować.
- Tryb drzewa: czarne tło i mocne kolory, działa z każdym efektem.

### Czeka na test

Prawdziwy projektor i drzewa. Czarne liście mocno pochłaniają światło, więc potrzebna będzie ciemność i mocny projektor.

## Iteracja 4, pierwsza część: Ogień, Siatka echo i Smugi (2026-12-30)

- Ogień: szybkie ręce zapalają płomienie, bas je podnosi, wysokie tony sypią iskrami. Trzy kolory ognia.
- Siatka echo: od 1 do 16 kafelków, każdy pokazuje DJ-a z innego momentu. Kafelek, na który trafia stopa, rośnie.
- Smugi (na prośbę Piotrka): kopie sylwetki opóźnione w rytmie, coraz starsze i coraz bardziej rozmyte.
- Efekty zmienia się przyciskami lub klawiszami 1-4. Zmiana czeka na uderzenie i rozlewa się od DJ-a.
- Automatyczna zmiana co 16, 32 lub 64 takty, liczona ze stóp (4 na takt), domyślnie wyłączona.
- Gdy efekt nie działa na danej karcie graficznej, zastępuje go Płyn.

### Czeka na test

Płynność na M3 i iPhonie, wygląd z prawdziwą kamerą, trafianie opóźnień w prawdziwą muzykę. Tempo jest na razie szacowane z odstępów między stopami, dokładny zegar to iteracja 3.

## Wersja na telefon (2026-12-30)

- Na telefonie obraz i panel są na jednej stronie, a pierwsze uruchomienie zaczyna od demo.
- Przyciski: kamera przednia, kamera tylna, muzyka z mikrofonu telefonu, demo.
- `docs/index.html` to gotowa strona dla GitHub Pages. Odświeża ją `npm run pages`.

### Czeka na test

Prawdziwy iPhone: płynność, dźwięk demo, kamera i mikrofon. Sprawdzone tylko w Chromium udającym telefon.

## Iteracja 2c: czerwona fala głosu (2026-12-30)

- Kształt prawdziwej fali głosu na dowolnym obrazie. Szept to cienka linia, krzyk to fala na około 40% wysokości ekranu.
- Trzy kształty: linia, lustrzana fala, okrąg wokół sylwetki. Tło przygasa do 40%.
- Głos z osobnego wejścia albo z muzyki, z odjęciem poziomu sprzed włączenia mikrofonu.
- Włączanie klawiszem `M`, w panelu, przełącznikiem FLX10 lub padem.

### Czeka na test

Prawdziwy głos i to, czy mikrofon z FLX10 słychać w kanale, który dostaje Chrome.

## Iteracje 2a i 2b: ręce i stemy sterują obrazem (2026-12-30)

- 2a: EQ, filtr, fadery i crossfader zmieniają obraz. Kanał, którego nie słychać, niczego nie zmienia.
- 2a: przypisywanie gałek, przycisków i suwaków Płynu, także z raportu `midi-flx10.json`.
- 2b: stemy włączają trzy warstwy: Drums to geometria i uderzenia, Vocal to sylwetka, Instrumental to płyn. Każdy deck ma swoją paletę.
- Wirtualny mikser w panelu. Beat demo ma osobne bębny, wokal i instrumental.
- Domyślne ustawienia pełnią rolę presetu „House”. Zmiany sceny co 16 lub 32 takty dojdą razem z tempem w iteracji 3.

Gdy ruszył już któryś fader, kanał z nieznaną pozycją fadera liczy się jako cichy. Inaczej nieużywane kanały 3 i 4 osłabiałyby reakcje.

### Czeka na test z FLX10

Prawdziwe numery MIDI, zachowanie przycisków stemów i stan stemów po załadowaniu utworu.

## Iteracja 1: pierwszy efekt, Płyn (2026-12-30)

Zrobiona przed testem FLX10 na prośbę Piotrka, bo nie potrzebuje kontrolera.

- Efekt Płyn: ręce mieszają ciecz, bas wypycha ją na zewnątrz i wysyła falę, góra dodaje iskry i drobne wiry.
- Trzy warstwy obrazu (rytm, człowiek, przestrzeń), na razie stale włączone. Przełączą je stemy w iteracji 2.
- Osobne okno na TV i panel z 6 suwakami, 5 palet.
- Tryb demo: rysowana postać i sztuczny beat.
- Limit błysków, automatyczna jakość, ponowne łączenie kamery i dźwięku.

### Czeka na test na MacBooku

Płynność i temperatura laptopa, trzaski w rekordboxie, prawdziwa kamera i światło, dźwięk z mikrofonu, TV przez HDMI.

## Iteracja 0: test sprzętu (2026-12-30)

- Strona diagnostyczna: kamera, dźwięk, kreator MIDI, pytania i raport `midi-flx10.json`.
- Tryb demo bez sprzętu (`?demo`).

### Ustalone z dokumentacji, przed testem na sprzęcie

- Chrome przyjmuje najwyżej 2 kanały z jednego wejścia dźwięku ([dyskusja W3C](https://lists.w3.org/Archives/Public/public-webrtc-logs/2024Nov/0191.html)). Jeśli master FLX10 jest na dalszych kanałach, potrzebny będzie mały łącznik na Macu.
- Ableton Link raczej odpada jako źródło tempa: przy podłączonym kontrolerze suwak TEMPO nie zmienia tempa Link ([rekordbox FAQ](https://rekordbox.com/en/support/faq/ableton-link)). Startujemy od analizy dźwięku.
- Mikrofon nie jest osobnym wejściem USB, ale trafia do kanału nagrywania ([VirtualDJ](https://virtualdj.com/manuals/hardware/pioneer/ddjflx10/advanced.html)).

### Czeka na test na sprzęcie

Wszystkie punkty z części 4 planu poza Link. Obciążenie laptopa da się rzetelnie sprawdzić dopiero z efektem, w iteracji 1.
