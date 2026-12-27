// File aperti da altre app con "Apri con Circus Launchpad" (spec §10.3): modulo nativo locale, solo Android.
import { requireNativeModule, type EventSubscription } from 'expo';

export interface IncomingFile {
  /** Nome del file come lo mostra l'app di provenienza, se lo dichiara. */
  name: string | null;
  /** Copia nella cache dell'app, da cancellare dopo l'uso; null se il file non è uno ZIP. */
  uri: string | null;
}

interface NativeModule {
  hasFile(): boolean;
  takeFile(): Promise<IncomingFile | null>;
  addListener(event: 'onFile', listener: () => void): EventSubscription;
}

const native = requireNativeModule<NativeModule>('OpenFile');

/** C'è un file ricevuto e non ancora ritirato. */
export const hasIncomingFile = (): boolean => native.hasFile();

/** Ritira il file ricevuto (una volta sola) e lo copia nella cache. */
export const takeIncomingFile = (): Promise<IncomingFile | null> => native.takeFile();

export const addIncomingFileListener = (listener: () => void): EventSubscription =>
  native.addListener('onFile', listener);
