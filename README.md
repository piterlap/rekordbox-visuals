# Wizualizacje na żywo do setu DJ

Teraz gotowa jest **iteracja 0**: strona, która sprawdza kamerę, dźwięk i kontroler DDJ-FLX10. Nie ma tu jeszcze żadnych efektów. Pełny plan: `PROMPT_wizualizacje_DJ.md`.

## Uruchomienie

Strona to jeden plik, `test-sprzetu.html`. Nic się nie instaluje i nie potrzeba internetu.

1. Zapisz plik na Macu.
2. Kliknij go prawym przyciskiem, wybierz „Otwórz w programie”, potem **Google Chrome**. Safari nie obsługuje MIDI.
3. Gdy Chrome zapyta o kamerę, mikrofon i MIDI, kliknij „Zezwól”.
4. Przejdź zakładki od 1 do 5. Na końcu kliknij „Zapisz raport”.

**Zatrzymanie:** zamknij kartę. Wyniki kreatora zostają, więc możesz wrócić później.

## Najczęstsze problemy

| Problem | Co zrobić |
|---|---|
| Chrome nie widzi kamery lub dźwięku | Ustawienia systemowe → Prywatność i ochrona → Kamera i Mikrofon → włącz Google Chrome, potem uruchom Chrome ponownie |
| Nie ma iPhone’a na liście | To samo konto Apple na obu urządzeniach, Wi-Fi i Bluetooth włączone, iPhone zablokowany i blisko Maca |
| Kontroler milczy | Postępuj według listy, którą pokaże strona |
| Kreator wykrył złą kontrolkę | „Wstecz”, potem powtórz ruch |

## Prywatność

Obraz i dźwięk nie są nagrywane ani wysyłane. Raport zawiera numery MIDI, poziomy głośności, nazwy urządzeń i Twoje odpowiedzi.

## Dla programisty

`npm install`, potem `npm run dev` (localhost), `npm test`, `npm run build` (jeden plik `dist/index.html`). Tryb bez sprzętu: dopisz `?demo` do adresu. Numery MIDI w trybie demo są zmyślone.
