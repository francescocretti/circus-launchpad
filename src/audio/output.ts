// Uscita comune dei pad (spec §11, §14.2): pad → master → [mono] → uscita del contesto. In mono la somma (L+R)/2 va
// uguale su tutti e due i canali: con una sola DI non si perde metà del suono (D-39). La media non supera mai il più
// forte dei due canali, quindi il tetto di −1 dBTP resta valido.
import { AudioContext, GainNode } from 'react-native-audio-api';
import { audioContext } from './voice';

// Il cambio avviene a volume zero, per non fare click su un pad che suona: si scende, si cambia percorso, si risale.
const SWITCH_TAU = 0.005; // costante di tempo della discesa e della risalita, in secondi
const SWITCH_MS = 35; // 7 costanti di tempo: −60 dB

interface Bus {
  context: AudioContext;
  master: GainNode;
  /** Un solo canale in ingresso: la libreria fa il mixdown, poi l'uscita stereo lo riceve su L e R. */
  mono: GainNode;
}

let bus: Bus | null = null;
let mono = false;
let switching: ReturnType<typeof setTimeout> | null = null;

// Un percorso alla volta, non due in parallelo con volumi opposti: in react-native-audio-api un GainNode collegato a
// due nodi consegna il segnale solo al primo (lavora sul buffer del suo ingresso).
function route({ context, master, mono: monoNode }: Bus) {
  master.disconnect();
  master.connect(mono ? monoNode : context.destination);
}

/** Nodo a cui collegare i pad; si ricrea da solo se il contesto audio è stato ricreato. */
export function outputNode(): GainNode {
  const context = audioContext();
  if (bus?.context !== context) {
    const monoNode = new GainNode(context, { channelCount: 1, channelCountMode: 'explicit' });
    monoNode.connect(context.destination);
    bus = { context, master: context.createGain(), mono: monoNode };
    route(bus);
  }
  return bus.master;
}

export function setMono(on: boolean) {
  if (on === mono) return;
  mono = on;
  if (!bus || bus.context !== audioContext()) return; // outputNode() lo creerà già giusto
  if (switching) return; // già in discesa: alla fine userà la scelta più recente
  const current = bus;
  // setTargetAtTime e non linearRamp: nella libreria una rampa lineare parte dalla fine dell'evento precedente, anche
  // se è passato molto tempo, e il volume cadrebbe di colpo. setTarget parte sempre dal livello attuale.
  current.master.gain.setTargetAtTime(0, current.context.currentTime, SWITCH_TAU);
  switching = setTimeout(() => {
    switching = null;
    if (bus !== current) return;
    route(current);
    current.master.gain.setTargetAtTime(1, current.context.currentTime, SWITCH_TAU);
  }, SWITCH_MS);
}
