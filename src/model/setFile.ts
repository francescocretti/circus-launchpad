// Contenuto di un file .circus (spec §10): lettura e controllo di set.json, nome del set importato. Nessun accesso a
// disco, così si prova con `npm test`.
import { emptyPad, PAD_COUNT, type PadConfig } from './pads.ts';
import type { PadSet } from './storage.ts';
import { extractEntry, readZipIndex, type ZipEntry, type ZipSource } from './zip.ts';

/** Tipo dichiarato quando si esporta un set; lo stesso del filtro in modules/open-file (D-38). */
export const SET_MIME = 'application/vnd.circus-launchpad';

/** Nome della copia di un sample: SHA-256 del contenuto più estensione. */
export const SAMPLE_ID = /^[0-9a-f]{64}\.[a-z0-9]{1,5}$/;

const MAX_SET_JSON = 1 << 20; // un set.json vero sta in pochi kB
export const NOT_A_SET = 'This is not a Circus Launchpad set, or the file is incomplete.';
const NEWER = 'This set was made with a newer version of the app. Update Circus Launchpad, then open it again.';

/** Uno slot mancante o in più (file modificato a mano, versioni future) non deve rompere la griglia. */
export function fillPads(pads: (Partial<PadConfig> | null | undefined)[]): PadConfig[] {
  return Array.from({ length: PAD_COUNT }, (_, i) => ({ ...emptyPad(i + 1), ...pads[i], slot: i + 1 }));
}

/** Legge set.json e l'indice di un file .circus. Se non è un set valido lancia un errore da mostrare all'utente. */
export function readSetFile(src: ZipSource): { set: PadSet; index: ZipEntry[] } {
  let raw: Partial<PadSet> | null;
  let index: ZipEntry[];
  try {
    index = readZipIndex(src);
    const entry = index.find((e) => e.name === 'set.json');
    if (!entry || entry.size > MAX_SET_JSON) throw new Error('set.json missing');
    const chunks: Uint8Array[] = [];
    extractEntry(src, entry, { write: (b) => chunks.push(b.slice()) });
    const bytes = new Uint8Array(entry.size);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.length;
    }
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error(NOT_A_SET);
  }
  if (typeof raw?.schemaVersion === 'number' && raw.schemaVersion > 1) throw new Error(NEWER);
  if (raw?.schemaVersion !== 1 || typeof raw.name !== 'string' || !Array.isArray(raw.pads)) throw new Error(NOT_A_SET);
  // L'id di un sample diventa il nome di un file: da un file esterno si accetta solo la forma prevista.
  const pads = fillPads(raw.pads).map((p) => (p.sample && !SAMPLE_ID.test(p.sample.id) ? { ...p, sample: null } : p));
  return { set: { ...(raw as PadSet), pads }, index };
}

/** Nome del set importato: quello del file o, se è già usato, "… (IMPORTED)", "… (IMPORTED 2)" e così via. */
export function importedName(name: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(name)) return name;
  let candidate = `${name} (IMPORTED)`;
  for (let n = 2; used.has(candidate); n++) candidate = `${name} (IMPORTED ${n})`;
  return candidate;
}
