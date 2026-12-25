// Web Audio API chime + Vibration + Browser Notifications + Web Speech API (TTS & Voice Commands)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playBakeryChime(type: 'step_done' | 'tick' | 'panic' = 'step_done'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes =
      type === 'step_done'
        ? [523.25, 659.25, 783.99] // C5 - E5 - G5 pleasant chime
        : type === 'panic'
        ? [440, 349.23]
        : [660];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.48);
    });

    if ('vibrate' in navigator) {
      navigator.vibrate(type === 'step_done' ? [140, 80, 200] : [80]);
    }
  } catch {
    // Audio blocked or unsupported
  }
}

export async function requestAndSendNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  try {
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    if (Notification.permission === 'granted') {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
    }
  } catch {
    // Ignore in restricted iFrame/sandbox
  }
}

export function speakStep(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'fr-FR';
    utter.rate = 0.98;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // Speech synthesis unsupported
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export interface SpeechRecognitionController {
  isSupported: boolean;
  start: (onCommand: (cmd: 'next' | 'repeat' | 'pause' | 'start') => void, onTranscript?: (text: string) => void) => boolean;
  stop: () => void;
}

export function createVoiceCommandController(): SpeechRecognitionController {
  const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const SpeechRecognitionCtor = (win.SpeechRecognition || win.webkitSpeechRecognition) as
    | (new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      })
    | undefined;

  let recognition: InstanceType<NonNullable<typeof SpeechRecognitionCtor>> | null = null;
  let active = false;

  return {
    isSupported: Boolean(SpeechRecognitionCtor),
    start(onCommand, onTranscript) {
      if (!SpeechRecognitionCtor) return false;
      try {
        recognition = new SpeechRecognitionCtor();
        recognition.lang = 'fr-FR';
        recognition.continuous = true;
        recognition.interimResults = false;
        active = true;

        recognition.onresult = (event) => {
          const lastIdx = event.results.length - 1;
          if (lastIdx < 0) return;
          const transcript = event.results[lastIdx][0]?.transcript?.toLowerCase().trim() ?? '';
          onTranscript?.(transcript);

          if (transcript.includes('suivant') || transcript.includes('après') || transcript.includes('étape')) {
            onCommand('next');
          } else if (transcript.includes('répète') || transcript.includes('relis') || transcript.includes('lire')) {
            onCommand('repeat');
          } else if (transcript.includes('pause') || transcript.includes('stop') || transcript.includes('arrête')) {
            onCommand('pause');
          } else if (transcript.includes('démarre') || transcript.includes('lance') || transcript.includes('reprend')) {
            onCommand('start');
          }
        };

        recognition.onend = () => {
          if (active && recognition) {
            try {
              recognition.start();
            } catch {
              active = false;
            }
          }
        };

        recognition.onerror = () => {
          active = false;
        };

        recognition.start();
        return true;
      } catch {
        active = false;
        return false;
      }
    },
    stop() {
      active = false;
      try {
        recognition?.stop();
      } catch {
        // Ignore
      }
      recognition = null;
    },
  };
}
