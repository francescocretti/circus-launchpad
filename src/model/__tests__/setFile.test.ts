/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyPad } from '../pads.ts';
import { importedName, readSetFile } from '../setFile.ts';
import { writeZip, type ZipSource } from '../zip.ts';

const memSource = (b: Uint8Array): ZipSource => ({ size: b.length, read: (o, l) => b.slice(o, o + l) });

function circus(files: Record<string, unknown>): Uint8Array {
  const parts: Uint8Array[] = [];
  writeZip(
    { write: (b) => parts.push(b.slice()) },
    Object.entries(files).map(([name, content]) => ({
      name,
      source: memSource(new TextEncoder().encode(typeof content === 'string' ? content : JSON.stringify(content))),
    })),
  );
  return new Uint8Array(Buffer.concat(parts));
}

const ID = `${'a'.repeat(64)}.wav`;
const sample = { id: ID, fileName: 'x.wav', durationSec: 1, sampleRate: 48000, channels: 2, loudnessLufs: -20, truePeakDbtp: -3 };
const valid = { schemaVersion: 1, id: 's', name: 'TOUR È 2026', updatedAt: '', pads: [{ ...emptyPad(1), sample }] };
const read = (files: Record<string, unknown>) => readSetFile(memSource(circus(files)));

test('set valido: nome con accenti, 12 pad, indice dei sample', () => {
  const { set, index } = read({ 'set.json': valid, [`samples/${ID}`]: 'audio' });
  assert.equal(set.name, 'TOUR È 2026');
  assert.equal(set.pads.length, 12);
  assert.deepEqual(set.pads[0].sample, sample);
  assert.equal(set.pads[11].slot, 12);
  assert.ok(index.some((e) => e.name === `samples/${ID}`));
});

test('ZIP qualunque, file casuale, file troncato: non è un set', () => {
  const notASet = /not a Circus Launchpad set/;
  assert.throws(() => read({ 'foto.txt': 'ciao' }), notASet);
  assert.throws(() => read({ 'set.json': 'non è JSON' }), notASet);
  assert.throws(() => read({ 'set.json': 'null' }), notASet);
  assert.throws(() => read({ 'set.json': { ...valid, pads: undefined } }), notASet);
  assert.throws(() => readSetFile(memSource(new Uint8Array(0))), notASet);
  assert.throws(() => readSetFile(memSource(new Uint8Array(500).fill(7))), notASet);
  const whole = circus({ 'set.json': valid });
  assert.throws(() => readSetFile(memSource(whole.slice(0, whole.length - 30))), notASet);
});

test('schema più recente: si chiede di aggiornare l’app', () => {
  assert.throws(() => read({ 'set.json': { ...valid, schemaVersion: 2 } }), /newer version/);
});

test('un id di sample che non è un hash si scarta: non deve diventare un percorso', () => {
  const pads = [{ ...emptyPad(1), sample: { ...sample, id: '../state.json' } }, { ...emptyPad(2), sample }];
  const { set } = read({ 'set.json': { ...valid, pads } });
  assert.equal(set.pads[0].sample, null);
  assert.equal(set.pads[1].sample?.id, ID);
});

test('nome del set importato: unico anche importando più volte lo stesso file', () => {
  assert.equal(importedName('TOUR', ['ALTRO']), 'TOUR');
  assert.equal(importedName('TOUR', ['TOUR']), 'TOUR (IMPORTED)');
  assert.equal(importedName('TOUR', ['TOUR', 'TOUR (IMPORTED)']), 'TOUR (IMPORTED 2)');
  assert.equal(importedName('TOUR', ['TOUR', 'TOUR (IMPORTED)', 'TOUR (IMPORTED 2)']), 'TOUR (IMPORTED 3)');
});
