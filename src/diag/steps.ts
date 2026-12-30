import type { StepKind } from './detect';

export interface Step {
  id: string;
  section: string;
  kind: StepKind;
  label: string; // short name, used in the report
  text: string; // what to do, in Polish
  quietMs: number; // silence needed before the wizard moves on by itself
}

const steps: Step[] = [];
let section = '';
const add = (id: string, kind: StepKind, label: string, text: string, quietMs = 1200) =>
  steps.push({ id, section, kind, label, text, quietMs });
const knob = (id: string, label: string, note = '') =>
  add(id, 'knob', label, `Przekręć ${label} do końca w lewo, do końca w prawo i wróć na środek.${note}`);
const fader = (id: string, label: string) =>
  add(id, 'knob', label, `Przesuń ${label} od końca do końca i z powrotem.`);
const button = (id: string, label: string, note = '') =>
  add(id, 'button', label, `Naciśnij krótko ${label}, odczekaj sekundę i naciśnij krótko jeszcze raz.${note}`);
const position = (id: string, label: string, text: string, quietMs = 2000) =>
  add(id, 'selector', label, text, quietMs);

section = 'Kanały';
for (const ch of [1, 2, 3, 4]) {
  knob(`ch${ch}-trim`, `TRIM na kanale ${ch}`);
  knob(`ch${ch}-hi`, `HI na kanale ${ch}`);
  knob(`ch${ch}-mid`, `MID na kanale ${ch}`);
  knob(`ch${ch}-low`, `LOW na kanale ${ch}`);
  knob(`ch${ch}-color`, `COLOR (filtr) na kanale ${ch}`);
  fader(`ch${ch}-fader`, `fader kanału ${ch}`);
}
fader('crossfader', 'crossfader');
for (const ch of [1, 2, 3, 4]) {
  position(`ch${ch}-assign-a`, `CROSSFADER ASSIGN kanału ${ch}: A`, `Przełącznik CROSSFADER ASSIGN kanału ${ch} ustaw na A. Jeśli już tam jest, przestaw go na THRU i wróć na A.`);
  position(`ch${ch}-assign-b`, `CROSSFADER ASSIGN kanału ${ch}: B`, `Przełącznik CROSSFADER ASSIGN kanału ${ch} ustaw na B.`);
  position(`ch${ch}-assign-thru`, `CROSSFADER ASSIGN kanału ${ch}: THRU`, `Przełącznik CROSSFADER ASSIGN kanału ${ch} ustaw na THRU.`);
}

section = 'Stemy';
const STEMS = [['drums', 'DRUMS'], ['vocal', 'VOCAL'], ['inst', 'INST']] as const;
const stems = (deck: number) => {
  for (const [id, name] of STEMS) button(`deck${deck}-${id}`, `${name} na decku ${deck}`, ' Stem ma się wyłączyć i włączyć.');
};
stems(1);
stems(2);
button('shift-left', 'SHIFT po lewej stronie');
for (const [id, name] of STEMS) button(`deck1-shift-${id}`, `SHIFT + ${name} na decku 1`, ' SHIFT trzymaj cały czas.');
position('deck-select-3', 'DECK SELECT: deck 3', 'Lewą stronę przełącz na deck 3.');
stems(3);
position('deck-select-1', 'DECK SELECT: deck 1', 'Lewą stronę przełącz z powrotem na deck 1.');
position('deck-select-4', 'DECK SELECT: deck 4', 'Prawą stronę przełącz na deck 4.');
stems(4);
position('deck-select-2', 'DECK SELECT: deck 2', 'Prawą stronę przełącz z powrotem na deck 2.');

section = 'Beat FX';
button('fx-on', 'BEAT FX ON/OFF');
knob('fx-depth', 'LEVEL/DEPTH');
for (const [id, name] of [['echo', 'ECHO'], ['reverb', 'REVERB'], ['trans', 'TRANS'], ['phaser', 'PHASER'], ['flanger', 'FLANGER']] as const) {
  position(`fx-${id}`, `Beat FX: ${name}`, `Wybierz efekt ${name}. Jeśli już jest wybrany, przejdź na sąsiedni i wróć. Potem nic nie ruszaj.`, 4000);
}
button('fx-beat-down', 'BEAT ◄');
button('fx-beat-up', 'BEAT ►');
for (const [id, name] of [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['master', 'MASTER'], ['mic', 'MIC'], ['sampler', 'SAMPLER']] as const) {
  position(`fx-ch-${id}`, `Beat FX CH SELECT: ${name}`, `CH SELECT w sekcji Beat FX ustaw na ${name}. Jeśli już tam jest, przejdź na sąsiednią pozycję i wróć.`, 3000);
}
for (const [id, name] of STEMS) button(`fx-part-${id}`, `FX PART SELECT: ${name}`);

section = 'Mikrofon';
position('mic-on', 'Mikrofon: ON', 'Przełącz mikrofon na ON. Jeśli już jest włączony, wyłącz go i włącz ponownie.');
position('mic-talkover', 'Mikrofon: TALKOVER', 'Przełącz mikrofon na TALKOVER.');
position('mic-off', 'Mikrofon: OFF', 'Przełącz mikrofon na OFF.');
knob('mic-level', 'głośność MIC 1', ' Ta gałka prawdopodobnie nic nie wyśle. Wtedy kliknij „Nic nie przyszło”.');
knob('mic-eq-hi', 'HI mikrofonu');
knob('mic-eq-low', 'LOW mikrofonu');

section = 'Pozostałe';
for (const name of ['DUB ECHO', 'SPACE', 'CRUSH', 'PITCH', 'NOISE', 'FILTER']) {
  button(`color-${name.toLowerCase().replace(' ', '-')}`, `SOUND COLOR FX: ${name}`, ' Jeśli nie masz takiego przycisku, pomiń.');
}
fader('deck1-tempo', 'suwak TEMPO na decku 1');
fader('deck2-tempo', 'suwak TEMPO na decku 2');
button('deck1-play', 'PLAY na decku 1');
button('deck2-play', 'PLAY na decku 2');
position('deck1-load', 'LOAD na deck 1', 'Zatrzymaj deck 1 i załaduj na niego utwór przyciskiem LOAD na kontrolerze.', 3000);
position('deck2-load', 'LOAD na deck 2', 'Zatrzymaj deck 2 i załaduj na niego utwór przyciskiem LOAD na kontrolerze.', 3000);
button('pad-1', 'pad numer 1 na decku 1');

export const STEPS: readonly Step[] = steps;

export interface Question { id: string; text: string; options?: string[]; needsBars?: boolean }

export const QUESTIONS: readonly Question[] = [
  { id: 'rekordboxVersion', text: 'Jaka to wersja rekordboxa? Na Macu: menu rekordbox, potem „rekordbox – informacje”.' },
  { id: 'stemCount', text: 'Na ile stemów dzieli Twój rekordbox? Sprawdź w jego ustawieniach.', options: ['3', '4', 'Nie wiem'] },
  { id: 'bassStem', text: 'Zagraj utwór z wyraźnym basem. Wyłączaj po kolei DRUMS, VOCAL i INST. Po wyłączeniu którego znika bas (uchem i na słupku basu)?', options: ['DRUMS', 'VOCAL', 'INST', 'Częściowo DRUMS i INST', 'Nie wiem'], needsBars: true },
  { id: 'stemsAfterLoad', text: 'Wyłącz VOCAL na decku 1, a potem załaduj na niego nowy utwór. Co się stało ze stemami?', options: ['Wróciły wszystkie', 'VOCAL został wyłączony', 'Nie wiem'] },
  { id: 'controllerNormal', text: 'Czy przez cały czas kontroler działał normalnie z rekordboxem?', options: ['Tak', 'Nie'] },
  { id: 'crackles', text: 'Czy słychać było trzaski lub przerwy w dźwięku?', options: ['Nie', 'Tak'] },
  { id: 'notes', text: 'Coś jeszcze? (niekoniecznie)' },
];
