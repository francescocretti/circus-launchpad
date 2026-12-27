// Set aperti da un'altra app con "Apri con Circus Launchpad" (spec §10.3, D-38): copia, anteprima e conferma.
// Niente si importa finché l'utente non tocca IMPORT.
import { useCallback, useEffect, useRef, useState } from 'react';
import { addIncomingFileListener, hasIncomingFile, takeIncomingFile } from '../../modules/open-file/src';
import { NOT_A_SET } from './setFile';
import { discardIncoming, previewSet, SetPreview } from './storage';

export type IncomingSet =
  | { phase: 'opening' }
  | { phase: 'ready' | 'importing'; preview: SetPreview }
  | { phase: 'error'; fileName: string | null; message: string };

const UNREADABLE = 'The file could not be read. Save it on the phone, then use IMPORT FROM FILE in EDIT → SET.';

/** Lascia disegnare il messaggio di attesa prima dell'importazione, che blocca il thread JS. */
const afterPaint = () => new Promise((r) => setTimeout(r, 50));

export function useIncomingSet(importFile: (uri: string) => void, onImported: () => void) {
  const [incoming, setIncoming] = useState<IncomingSet | null>(null);
  const copy = useRef<string | null>(null); // copia nella cache del file in attesa di conferma
  const turn = useRef(0); // invalida una copia ancora in corso se si annulla o arriva un altro file

  const drop = useCallback(() => {
    turn.current++;
    if (copy.current) discardIncoming(copy.current);
    copy.current = null;
  }, []);

  const receive = useCallback(async () => {
    if (!hasIncomingFile()) return;
    drop();
    const mine = turn.current;
    setIncoming({ phase: 'opening' });
    let file;
    try {
      file = await takeIncomingFile();
    } catch {
      if (mine === turn.current) setIncoming({ phase: 'error', fileName: null, message: UNREADABLE });
      return;
    }
    if (mine !== turn.current) {
      if (file?.uri) discardIncoming(file.uri);
      return;
    }
    if (!file) return setIncoming(null);
    if (!file.uri) return setIncoming({ phase: 'error', fileName: file.name, message: NOT_A_SET });
    copy.current = file.uri;
    try {
      setIncoming({ phase: 'ready', preview: previewSet(file.uri) });
    } catch (e) {
      drop();
      setIncoming({ phase: 'error', fileName: file.name, message: e instanceof Error ? e.message : String(e) });
    }
  }, [drop]);

  // Il file può essere arrivato prima dell'avvio di JS (app chiusa) o arrivare dopo (app già aperta).
  useEffect(() => {
    const sub = addIncomingFileListener(() => void receive());
    const t = setTimeout(() => void receive(), 0);
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [receive]);

  const dismiss = useCallback(() => {
    drop();
    setIncoming(null);
  }, [drop]);

  const confirm = useCallback(async () => {
    const uri = copy.current;
    if (!uri || incoming?.phase !== 'ready') return;
    setIncoming({ ...incoming, phase: 'importing' });
    await afterPaint();
    if (copy.current !== uri) return; // intanto è arrivato un altro file
    try {
      importFile(uri);
      setIncoming(null);
      onImported();
    } catch (e) {
      setIncoming({ phase: 'error', fileName: null, message: e instanceof Error ? e.message : String(e) });
    } finally {
      drop();
    }
  }, [incoming, importFile, onImported, drop]);

  return { incoming, confirm, dismiss };
}
