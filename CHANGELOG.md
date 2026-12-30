# Dziennik zmian

## Iteracja 0: test sprzętu (2026-12-30)

- Strona diagnostyczna: kamera, dźwięk, kreator MIDI, pytania i raport `midi-flx10.json`.
- Tryb demo bez sprzętu (`?demo`).

### Ustalone z dokumentacji, przed testem na sprzęcie

- Chrome przyjmuje najwyżej 2 kanały z jednego wejścia dźwięku ([dyskusja W3C](https://lists.w3.org/Archives/Public/public-webrtc-logs/2024Nov/0191.html)). Jeśli master FLX10 jest na dalszych kanałach, potrzebny będzie mały łącznik na Macu.
- Ableton Link raczej odpada jako źródło tempa: przy podłączonym kontrolerze suwak TEMPO nie zmienia tempa Link ([rekordbox FAQ](https://rekordbox.com/en/support/faq/ableton-link)). Startujemy od analizy dźwięku.
- Mikrofon nie jest osobnym wejściem USB, ale trafia do kanału nagrywania ([VirtualDJ](https://virtualdj.com/manuals/hardware/pioneer/ddjflx10/advanced.html)).

### Czeka na test na sprzęcie

Wszystkie punkty z części 4 planu poza Link. Obciążenie laptopa da się rzetelnie sprawdzić dopiero z efektem, w iteracji 1.
