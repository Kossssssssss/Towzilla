// Портали (CrazyGames): реклама, збереження, події геймплею.
// SDK вантажиться лише тоді, коли гра справді відкрита на CrazyGames (або ?portal=crazy).
interface CrazySdk {
  init(): Promise<void>;
  game: { gameplayStart(): void; gameplayStop(): void; happytime(): void };
  ad: {
    requestAd(type: 'midgame' | 'rewarded', cb: { adStarted?: () => void; adFinished?: () => void; adError?: (e: unknown) => void }): void;
  };
  data: { getItem(k: string): string | null; setItem(k: string, v: string): void };
}

let sdk: CrazySdk | null = null;

function onCrazyGames(): boolean {
  if (/[?&]portal=crazy\b/.test(location.search)) return true;
  const re = /(^|\.)(crazygames\.[a-z.]+|1001juegos\.com)$/;
  try {
    if (document.referrer && re.test(new URL(document.referrer).hostname)) return true;
  } catch {
    /* дивний referrer */
  }
  return re.test(location.hostname);
}

export const portal = {
  /** Чи є реклама: без неї кнопки «×2 за рекламу» не показуємо. */
  get ads(): boolean {
    return !!sdk;
  },

  async init(): Promise<void> {
    if (!onCrazyGames()) return;
    try {
      await new Promise<void>((ok, bad) => {
        const s = document.createElement('script');
        s.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
        s.onload = () => ok();
        s.onerror = () => bad(new Error('sdk'));
        document.head.appendChild(s);
        setTimeout(() => bad(new Error('timeout')), 5000);
      });
      const s = (window as unknown as { CrazyGames?: { SDK: CrazySdk } }).CrazyGames?.SDK;
      if (!s) return;
      await s.init();
      sdk = s;
    } catch {
      sdk = null; // без SDK гра працює так само, тільки без реклами
    }
  },

  start(): void {
    sdk?.game.gameplayStart();
  },
  stop(): void {
    sdk?.game.gameplayStop();
  },
  happy(): void {
    sdk?.game.happytime();
  },

  /** Показати рекламу; done(true) — переглянута до кінця. pause — гра й звук на паузі. */
  ad(type: 'midgame' | 'rewarded', pause: (on: boolean) => void, done: (ok: boolean) => void): void {
    if (!sdk) {
      done(false);
      return;
    }
    let over = false;
    const end = (ok: boolean) => {
      if (over) return;
      over = true;
      pause(false);
      done(ok);
    };
    sdk.ad.requestAd(type, { adStarted: () => pause(true), adFinished: () => end(true), adError: () => end(false) });
  },

  read(k: string): string | null {
    try {
      return sdk ? sdk.data.getItem(k) : localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  write(k: string, v: string): void {
    try {
      if (sdk) sdk.data.setItem(k, v);
      else localStorage.setItem(k, v);
    } catch {
      /* приватний режим */
    }
  },
};
