// Listening. The browser's speech recognition writes down what it hears, and the commands are picked out of that.
export type Cmd = 'left' | 'right' | 'fire';
export type Lang = 'en' | 'pl';
export type State = 'off' | 'listening' | 'denied' | 'none';

// What the recogniser tends to write when it hears the three words, mistakes included.
const WORDS: Record<Lang, Record<string, Cmd>> = {
  en: {
    left: 'left', lefty: 'left', lift: 'left', lefts: 'left', laughed: 'left', loft: 'left', lef: 'left',
    right: 'right', write: 'right', wright: 'right', rite: 'right', righty: 'right', rights: 'right', alright: 'right', ride: 'right',
    fire: 'fire', fired: 'fire', fires: 'fire', fiery: 'fire', hire: 'fire', higher: 'fire', fyre: 'fire', shoot: 'fire',
  },
  pl: {
    lewo: 'left', lewa: 'left', lewą: 'left', lewy: 'left', levo: 'left',
    prawo: 'right', prawa: 'right', prawą: 'right', prawy: 'right', brawo: 'right',
    ognia: 'fire', ogień: 'fire', ogien: 'fire', ogniem: 'fire', pal: 'fire', strzelaj: 'fire', strzał: 'fire',
  },
};

/** The commands in a piece of text, in the order they were said. */
export function parse(text: string, lang: Lang): Cmd[] {
  const out: Cmd[] = [];
  for (const w of text.toLowerCase().split(/[^\p{L}]+/u)) {
    const c = WORDS[lang][w];
    if (c !== undefined) out.push(c);
  }
  return out;
}

// Only what is used of the Web Speech API: TypeScript does not know it.
interface Result {
  readonly isFinal: boolean;
  readonly length: number;
  [i: number]: { transcript: string };
}
interface ResultEvent {
  resultIndex: number;
  results: { readonly length: number; [i: number]: Result };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: ResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const Make = w.SpeechRecognition ?? w.webkitSpeechRecognition;

export const supported = Make !== undefined;

export interface Ear {
  setLang(lang: Lang): void;
  stop(): void;
}

/** Start listening. Words come in while they are still being said, and the browser rewrites and regroups them
 *  until a phrase is final. So everything that is not final yet is read again each time, and only the commands
 *  that are new since the last reading are passed on. */
export function listen(first: Lang, onCmd: (c: Cmd) => void, onText: (t: string) => void, onState: (s: State) => void): Ear {
  let lang = first;
  let rec: Recognition | null = null;
  let wanted = true;
  // The first phrase that is not final yet, and how many commands have been passed on from there onwards.
  let from = 0;
  let told = 0;
  let startedAt = 0;

  const open = (): void => {
    if (Make === undefined || !wanted) return;
    const r = new Make();
    rec = r;
    r.lang = lang === 'pl' ? 'pl-PL' : 'en-US';
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onstart = () => {
      from = 0;
      told = 0;
      startedAt = Date.now();
      onState('listening');
    };
    r.onresult = (e) => {
      const read = (): string => {
        let text = '';
        for (let i = from; i < e.results.length; i++) text += ` ${e.results[i]![0]!.transcript}`;
        return text;
      };
      const text = read();
      const cmds = parse(text, lang);
      for (let k = told; k < cmds.length; k++) onCmd(cmds[k]!);
      told = Math.max(told, cmds.length);
      onText(text.trim());
      // Phrases that are final will not change any more: leave them behind.
      while (from < e.results.length && e.results[from]!.isFinal) {
        told -= parse(e.results[from]![0]!.transcript, lang).length;
        from++;
      }
      told = Math.max(0, Math.min(told, parse(read(), lang).length));
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        wanted = false;
        onState('denied');
      }
    };
    // The browser stops listening after a while, or after a silence. Start again.
    r.onend = () => {
      if (rec === r) rec = null;
      // Slower if it gave up at once, as it does without a network.
      if (wanted) setTimeout(open, Date.now() - startedAt < 1000 ? 1500 : 150);
    };
    try {
      r.start();
    } catch {
      setTimeout(open, 500);
    }
  };
  if (Make === undefined) onState('none');
  else open();

  return {
    setLang(l: Lang): void {
      lang = l;
      // Ending the session starts a new one in the new language.
      if (rec !== null) rec.abort();
    },
    stop(): void {
      wanted = false;
      if (rec !== null) rec.abort();
      onState('off');
    },
  };
}
