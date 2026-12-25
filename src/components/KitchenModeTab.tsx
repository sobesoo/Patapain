import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookmarkCheck,
  Check,
  ChevronRight,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Snowflake,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CalculatedRecipe, TimelineStep } from '../types/bread';
import {
  createVoiceCommandController,
  playBakeryChime,
  requestAndSendNotification,
  speakStep,
  stopSpeaking,
} from '../utils/audioAndSpeech';
import { formatClockTime, formatDuration } from '../utils/breadEngine';
import { GestureIllustration } from './GestureIllustration';

interface KitchenModeTabProps {
  recipe: CalculatedRecipe;
  onLogBake: () => void;
}

export const KitchenModeTab: React.FC<KitchenModeTabProps> = ({ recipe, onLogBake }) => {
  const [steps, setSteps] = useState<TimelineStep[]>(recipe.steps);
  const [activeIndex, setActiveIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(() => (recipe.steps[0]?.durationMinutes ?? 10) * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [lastVoicePhrase, setLastVoicePhrase] = useState<string>('');
  const [voiceError, setVoiceError] = useState<string>('');
  const [panicOpen, setPanicOpen] = useState(false);
  const [panicAppliedMsg, setPanicAppliedMsg] = useState<string | null>(null);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  const voiceRef = useRef(createVoiceCommandController());
  const prevRecipeRef = useRef(recipe.title + recipe.totalLeadMinutes + recipe.steps.length);

  // Sync when recipe changes significantly
  useEffect(() => {
    const sig = recipe.title + recipe.totalLeadMinutes + recipe.steps.length;
    if (sig !== prevRecipeRef.current) {
      prevRecipeRef.current = sig;
      setSteps(recipe.steps);
      setActiveIndex(0);
      setRemainingSeconds((recipe.steps[0]?.durationMinutes ?? 10) * 60);
      setIsRunning(false);
      setPanicAppliedMsg(null);
    }
  }, [recipe]);

  const currentStep = steps[activeIndex] ?? steps[0];

  // Countdown interval
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setIsRunning(false);
          playBakeryChime('step_done');
          const msg = `Étape terminée : ${currentStep?.title ?? ''}`;
          requestAndSendNotification('Patapain — Minuteur terminé', msg);
          if (autoSpeak && currentStep) {
            speakStep(`${msg}. Passez à l'étape suivante.`);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, currentStep, autoSpeak]);

  // Cleanup speech on unmount
  useEffect(() => {
    const controller = voiceRef.current;
    return () => {
      controller.stop();
      stopSpeaking();
    };
  }, []);

  const selectStep = (idx: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, idx));
    setActiveIndex(clamped);
    setRemainingSeconds((steps[clamped]?.durationMinutes ?? 1) * 60);
    setIsRunning(false);
    if (autoSpeak && steps[clamped]) {
      speakStep(steps[clamped].voiceScript);
    }
  };

  const handleNextStep = () => {
    if (activeIndex < steps.length - 1) {
      selectStep(activeIndex + 1);
    } else {
      setIsRunning(false);
      playBakeryChime('step_done');
    }
  };

  const toggleVoiceCommands = () => {
    if (voiceActive) {
      voiceRef.current.stop();
      setVoiceActive(false);
      setLastVoicePhrase('');
      return;
    }
    setVoiceError('');
    if (!voiceRef.current.isSupported) {
      setVoiceError('Commandes vocales non prises en charge par ce navigateur (utilisez Chrome / Edge).');
      return;
    }
    const ok = voiceRef.current.start(
      (cmd) => {
        if (cmd === 'next') {
          setActiveIndex((prev) => {
            const nextIdx = Math.min(steps.length - 1, prev + 1);
            setRemainingSeconds((steps[nextIdx]?.durationMinutes ?? 1) * 60);
            setIsRunning(false);
            if (steps[nextIdx]) speakStep(steps[nextIdx].voiceScript);
            return nextIdx;
          });
        } else if (cmd === 'repeat') {
          setActiveIndex((prev) => {
            if (steps[prev]) speakStep(steps[prev].voiceScript);
            return prev;
          });
        } else if (cmd === 'pause') {
          setIsRunning(false);
        } else if (cmd === 'start') {
          setIsRunning(true);
        }
      },
      (transcript) => setLastVoicePhrase(transcript)
    );
    if (ok) {
      setVoiceActive(true);
    } else {
      setVoiceError('Impossible d’activer le microphone.');
    }
  };

  const enableNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifEnabled(perm === 'granted');
    if (perm === 'granted') {
      playBakeryChime('tick');
    }
  };

  // Panic mode actions
  const applyPanicExtendFermentation = (extraMinutes: number) => {
    playBakeryChime('panic');
    const shiftMs = extraMinutes * 60 * 1000;
    const updated = steps.map((s, idx) => {
      if (idx === activeIndex) {
        return {
          ...s,
          durationMinutes: s.durationMinutes + extraMinutes,
          endTimestamp: s.endTimestamp + shiftMs,
          tip: `Prolongation +${extraMinutes} min appliquée (pâte encore fraîche)`,
        };
      }
      if (idx > activeIndex) {
        return {
          ...s,
          startTimestamp: s.startTimestamp + shiftMs,
          endTimestamp: s.endTimestamp + shiftMs,
        };
      }
      return s;
    });
    setSteps(updated);
    setRemainingSeconds((prev) => prev + extraMinutes * 60);
    setPanicAppliedMsg(`+${extraMinutes} min ajoutées à l’étape en cours et planning décalé.`);
    setPanicOpen(false);
  };

  const applyPanicEmergencyFridge = () => {
    playBakeryChime('panic');
    const now = Date.now();
    const emergencyStep: TimelineStep = {
      id: 'panic_fridge',
      title: 'Blocage d’urgence au froid (4°C)',
      phase: 'Fermentation',
      durationMinutes: 12 * 60,
      startTimestamp: now,
      endTimestamp: now + 12 * 60 * 60 * 1000,
      gestureType: 'fermentation',
      instruction:
        'Rabattez délicatement la pâte, placez-la en bac huilé ou banneton couvert hermétiquement et mettez au réfrigérateur à 4°C (jusqu’à 24h). À votre retour, sortez-la et enfournez directement à froid +5 min de cuisson',
      voiceScript:
        'Protocole d’urgence activé. Couvrez hermétiquement la pâte et placez-la au réfrigérateur à 4 degrés jusqu’à 24 heures.',
      tip: 'Si la pâte est déjà façonnée, passez directement au four très chaud dès la sortie du frigo',
    };
    const nextSteps = [...steps.slice(0, activeIndex + 1), emergencyStep, ...steps.slice(activeIndex + 1)];
    setSteps(nextSteps);
    setActiveIndex(activeIndex + 1);
    setRemainingSeconds(emergencyStep.durationMinutes * 60);
    setIsRunning(true);
    setPanicAppliedMsg('Protocole de blocage au froid (4°C) inséré et minuteur lancé.');
    setPanicOpen(false);
    if (autoSpeak) speakStep(emergencyStep.voiceScript);
  };

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  };

  const totalStepSec = Math.max(60, (currentStep?.durationMinutes ?? 1) * 60);
  const progressPct = Math.min(100, Math.max(0, ((totalStepSec - remainingSeconds) / totalStepSec) * 100));

  const timeSummary = useMemo(
    () => `${steps.length} étapes · Fin prévue ${formatClockTime(steps[steps.length - 1]?.endTimestamp ?? Date.now())}`,
    [steps]
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 bg-[#16151A]">
      {/* Header row */}
      <div
        className="relative flex flex-col justify-between border-none px-6 py-5 rounded-2xl overflow-hidden bg-[#16151A] shadow-lg h-[251px] mt-0 mb-[-6px]"
      >
        <div
          className="absolute inset-0 bg-cover bg-no-repeat pointer-events-none"
          style={{
            backgroundImage: 'url("https://www.restauranteokela.eus/wp-content/uploads/2026/11/panes-r-sticos-frente-al-horno-de-le-a-1-f44a2341.png")',
            backgroundPosition: '50% 42%',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#16151A]/5 via-[#16151A]/55 to-[#16151A] pointer-events-none" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-none w-full">
          <div className="pl-[7px]">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
              Mode Cuisine
            </h1>
            <p className="mt-1 text-[14px] font-bold text-[#e2dcf0]">
              {recipe.title} · {timeSummary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-[-12px]">
            {!notifEnabled && typeof Notification !== 'undefined' && (
              <button
                type="button"
                onClick={enableNotifications}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#343041] px-3 py-2 text-[13px] leading-[18px] font-medium text-[#e0aaff] hover:border-[#9D4EDD]/50 min-h-[40px]"
              >
                <Bell className="w-3.5 h-3.5 text-[#e0aaff] border-[#e0aaff]" />
                Alertes
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanicOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBBF24]/15 border-2 border-[#FBBF24]/70 px-3.5 py-2 text-[13px] leading-[18px] font-bold not-italic no-underline text-[#FBBF24] hover:bg-[#FBBF24]/25 transition-colors min-h-[40px]"
            >
              <AlertTriangle className="w-4 h-4 [&>path:nth-of-type(1)]:text-[14px]" />
              J’ai un imprévu
            </button>
          </div>
        </div>
      </div>

      {panicAppliedMsg && (
        <div className="mt-4 rounded-xl bg-[#2A2735] border border-[#9D4EDD]/50 px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#F8FAFC]">
          <span>{panicAppliedMsg}</span>
          <button
            type="button"
            onClick={() => setPanicAppliedMsg(null)}
            className="text-[#a39bb5] hover:text-[#F8FAFC]"
            aria-label="Masquer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Active Timer + Gesture SVG + Voice Controls */}
        <div className="lg:col-span-7 space-y-5">
          {currentStep && (
            <div className="rounded-2xl bg-[#211F29] border border-[#343041] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#a39bb5]">
                <span className="mt-[5px] pl-[9px] text-[13px] leading-[20px] font-normal text-[#a39bb5]">
                  {activeIndex === 0 && (currentStep.title === 'Rafraîchi du levain liquide' || (currentStep.phase === 'Préparation' && steps.length === 11))
                    ? 'Étape 1 sur 10 · Préparation'
                    : `Étape ${activeIndex + 1} sur ${steps.length} · ${currentStep.phase}`}
                </span>
                <span className="mt-[5px] font-['Plus_Jakarta_Sans'] text-[13px] leading-[20px] text-[#a39bb5]">
                  {formatClockTime(currentStep.startTimestamp)} → {formatClockTime(currentStep.endTimestamp)}
                </span>
              </div>

              <div className="pl-[8px]">
                <h2 className="font-display text-[21px] leading-[32px] w-[760px] max-w-full h-[32px] font-bold text-[#c1bdcc]">
                  {currentStep.title}
                </h2>
                <p className="mt-[4px] ml-0 font-normal text-[13px] leading-[20px] w-[480px] max-w-full h-[48px] text-[#a39bb5]">
                  {currentStep.instruction}
                </p>
                {currentStep.tip && (
                  <p className="mt-3 inline-block rounded-lg bg-[#9D4EDD]/12 border border-[#FBBF24]/30 px-3 py-2 text-[13px] leading-[18px] text-[#a39bb5]">
                    <span className="font-normal text-[#a39bb5]">Astuce :</span> {currentStep.tip}
                  </p>
                )}
              </div>

              {/* Animated SVG Gesture Illustration */}
              <GestureIllustration gesture={currentStep.gestureType} />

              {/* Circular Radar / Airlock Timer */}
              <div
                className={`rounded-xl bg-[#16151A] border border-dashed p-5 transition-colors ${
                  remainingSeconds <= 60 && isRunning
                    ? 'border-[#FBBF24] shadow-[0_0_20px_rgba(255,208,0,0.18)]'
                    : 'border-[#343041]'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* Airlock / Radar SVG Dial */}
                  <div className="relative h-36 w-36 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
                      {/* Outer astrolabe housing */}
                      <circle cx="70" cy="70" r="64" fill="#211F29" stroke="#FBBF24" strokeOpacity="0.35" strokeWidth="1" />
                      {/* Concentric dashed lunar rings */}
                      <circle cx="70" cy="70" r="54" fill="none" stroke="#E0AAFF" strokeOpacity="0.22" strokeWidth="0.75" strokeDasharray="3 5" />
                      <circle cx="70" cy="70" r="38" fill="none" stroke="#FBBF24" strokeOpacity="0.18" strokeWidth="0.75" strokeDasharray="2 4" />
                      {/* Crosshair axes */}
                      <line x1="70" y1="10" x2="70" y2="130" stroke="#FBBF24" strokeOpacity="0.15" strokeWidth="0.75" strokeDasharray="2 4" />
                      <line x1="10" y1="70" x2="130" y2="70" stroke="#FBBF24" strokeOpacity="0.15" strokeWidth="0.75" strokeDasharray="2 4" />
                      {/* Progress arc */}
                      <circle
                        cx="70"
                        cy="70"
                        r="58"
                        fill="none"
                        stroke={remainingSeconds <= 60 && isRunning ? '#FBBF24' : '#9D4EDD'}
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 58}
                        strokeDashoffset={2 * Math.PI * 58 * (1 - Math.max(0, Math.min(100, progressPct)) / 100)}
                        className="transition-all duration-300"
                      />
                      {/* Sweeping radar line when running */}
                      {isRunning && (
                        <line
                          x1="70"
                          y1="70"
                          x2="70"
                          y2="14"
                          stroke={remainingSeconds <= 60 ? '#FBBF24' : '#E0AAFF'}
                          strokeWidth="1.5"
                          strokeOpacity="0.7"
                          className="radar-sweep-active"
                        />
                      )}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                      <span className="font-mono-num text-[10px] uppercase tracking-widest text-[#a39bb5]">
                        T-MOINS
                      </span>
                      <span
                        className={`font-mono-num text-xl font-bold mt-0.5 ${
                          remainingSeconds <= 60 && isRunning ? 'text-[#FBBF24]' : 'text-[#F8FAFC]'
                        }`}
                      >
                        {formatTimer(remainingSeconds)}
                      </span>
                    </div>
                  </div>

                  {/* Controls & telemetry */}
                  <div className="flex-1 w-full space-y-3 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#2A2735] border border-[#343041] px-2 py-0.5 font-mono-num text-[12px] leading-[18px] uppercase tracking-wider text-[#FBBF24]">
                        {Math.round(progressPct)}%
                      </span>
                      <span className="text-[12px] font-mono-num uppercase tracking-wider text-[#a39bb5]">
                        Sas de minuterie · {currentStep.phase}
                      </span>
                    </div>

                    <div className="flex items-center justify-center sm:justify-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsRunning((r) => !r)}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-3 text-[13px] font-bold min-h-[48px] border transition-colors hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold hover:border-[#FBBF24]/60 focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                          isRunning
                            ? 'bg-[#9D4EDD] text-[13px] leading-[18px] text-[#fbbf23] font-bold border-[#FBBF24]/60 shadow-[0_0_16px_rgba(157,78,221,0.25)]'
                            : remainingSeconds <= 60 && isRunning
                            ? 'bg-[#FBBF24] text-[#16151A] hover:opacity-90 border-[#FBBF24]'
                            : 'bg-[#9D4EDD] text-[#dddaee] border-[#FBBF24]/30 hover:bg-[#A855F7]'
                        }`}
                      >
                        {isRunning ? <Pause className="w-4 h-4 text-[13px]" /> : <Play className="w-4 h-4 fill-current text-[13px]" />}
                        {isRunning ? 'Pause' : 'Démarrer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsRunning(false);
                          setRemainingSeconds(currentStep.durationMinutes * 60);
                        }}
                        className="p-3 rounded-lg bg-[#2A2735] border border-[#343041] text-[#F8FAFC] hover:text-[#FBBF24] hover:border-[#FBBF24]/60 min-h-[48px] min-w-[48px] flex items-center justify-center"
                        aria-label="Réinitialiser ce minuteur"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="h-1.5 w-full rounded-sm bg-[#2A2735] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          remainingSeconds <= 60 && isRunning ? 'bg-[#FBBF24]' : 'bg-[#38BDF8]'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Hands-free Speech Controls + Next Step */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakStep(currentStep.voiceScript)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#343041] px-3.5 py-2.5 text-[13px] leading-[18px] font-medium text-[#a39bb5] hover:border-[#9D4EDD]/50 min-h-[44px]"
                  >
                    <Volume2 className="w-4 h-4 text-[#9D4EDD]" />
                    Lire l’étape
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoSpeak((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-[18px] font-medium border min-h-[44px] ${
                      autoSpeak
                        ? 'bg-[#2A2735] border-[#9D4EDD] text-[#9D4EDD]'
                        : 'bg-[#16151A]/60 border-[#343041] text-[#a39bb5]'
                    }`}
                  >
                    {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    Auto vocal
                  </button>
                  <button
                    type="button"
                    onClick={toggleVoiceCommands}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-[18px] font-medium border min-h-[44px] ${
                      voiceActive
                        ? 'bg-[#9D4EDD] border-[#9D4EDD] text-[#F8FAFC]'
                        : 'bg-[#2A2735] border-[#343041] text-[#a39bb5]'
                    }`}
                  >
                    {voiceActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-[#a39bb5]" />}
                    {voiceActive ? 'Écoute active' : 'Mains libres'}
                  </button>
                </div>

                {activeIndex < steps.length - 1 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#9D4EDD]/50 px-4 py-2.5 text-[14px] leading-[18px] font-bold text-[#9D4EDD] hover:bg-[#9D4EDD]/15 min-h-[44px]"
                  >
                    Étape suivante
                    <SkipForward className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLogBake}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-[14px] leading-[18px] font-bold text-[#16151A] hover:opacity-90 min-h-[44px]"
                  >
                    <BookmarkCheck className="w-4 h-4" />
                    Noter cette fournée
                  </button>
                )}
              </div>

              {voiceActive && (
                <p className="text-xs text-[#9D4EDD]">
                  Dites « Suivant », « Répéter », « Démarrer » ou « Pause »
                  {lastVoicePhrase ? ` Dernier mot capté : « ${lastVoicePhrase} »` : ''}
                </p>
              )}
              {voiceError && <p className="text-xs text-[#FBBF24]">{voiceError}</p>}
            </div>
          )}
        </div>

        {/* Right: Lunar Phases & Grimoire Timeline */}
        <aside className="lg:col-span-5 rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-3">
          <div className="flex items-center justify-between border-none h-[33px] w-[752px] max-w-full ml-[9px]">
            <h3 className="text-[14px] leading-[20px] font-bold text-[#a39bb5] font-['Plus_Jakarta_Sans'] mt-0 ml-[6px] mr-0">
              Cycle du levain
            </h3>
            <span className="font-mono-num text-[13px] leading-[20px] font-bold text-[#a39bb5] ml-0 pl-0 mr-[-2px]">
              {formatDuration(recipe.totalLeadMinutes)}
            </span>
          </div>

          <div className="divide-y divide-[#343041]">
            {steps.map((step, idx) => {
              const isCurrent = idx === activeIndex;
              const isDone = idx < activeIndex;
              const isColdOrWater =
                step.gestureType === 'autolyse' || /froid|frigo|eau/i.test(step.title);
              const phaseRatio = steps.length > 1 ? idx / (steps.length - 1) : 1;
              return (
                <button
                  key={`${step.id}-${idx}`}
                  type="button"
                  onClick={() => selectStep(idx)}
                  className={`w-[764px] max-w-full ml-[4px] text-left py-3 px-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors min-h-[56px] ${
                    isCurrent ? 'bg-[#2A2735] border border-[#FBBF24]/30' : 'hover:bg-[#2A2735]/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Moon phase progression icon */}
                    <span
                      className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 border ${
                        isCurrent
                          ? 'bg-[#9D4EDD]/20 border-[#FBBF24] text-[#FBBF24]'
                          : isDone
                          ? 'bg-[#FBBF24]/15 border-[#FBBF24]/60 text-[#FBBF24]'
                          : isColdOrWater
                          ? 'bg-[#38BDF8]/12 border-[#38BDF8]/40 text-[#38BDF8]'
                          : 'bg-[#16151A] border-[#343041] text-[#a39bb5]'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <svg viewBox="0 0 20 20" className="w-4 h-4" aria-hidden="true">
                          <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.65" />
                          {phaseRatio >= 0.8 ? (
                            <circle cx="10" cy="10" r="6" fill="currentColor" />
                          ) : phaseRatio >= 0.55 ? (
                            <path d="M10 3a7 7 0 0 1 0 14 4 7 0 0 1 0-14z" fill="currentColor" />
                          ) : phaseRatio >= 0.3 ? (
                            <path d="M10 3a7 7 0 0 1 0 14V3z" fill="currentColor" />
                          ) : (
                            <path d="M10 3a7 7 0 0 1 0 14 5.2 7 0 0 0 0-14z" fill="currentColor" />
                          )}
                        </svg>
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium truncate text-[#a39bb5]">
                        {step.title}
                      </div>
                      <div className="text-[12px] leading-[18px] text-[#a39bb5] font-mono-num">
                        {formatClockTime(step.startTimestamp)} · {formatDuration(step.durationMinutes)}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 ${
                      isCurrent ? 'text-[#E0AAFF]' : isDone ? 'text-[#FBBF24]' : 'text-[#a39bb5]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Panic Mode Modal */}
      {panicOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#16151A]/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="panic-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#211F29] border border-[#FBBF24]/35 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#FBBF24]/20 pb-3">
              <div className="flex items-center gap-3">
                <span className="h-9 w-9 rounded-full bg-[#16151A] border border-[#FBBF24]/50 text-[#FBBF24] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <div>
                  <h3 id="panic-modal-title" className="text-lg font-bold font-display text-[#F8FAFC]">
                    Mode Imprévu — Sauvetage de pâte
                  </h3>
                  <p className="text-xs text-[#a39bb5] mt-0.5">
                    Choisissez la situation rencontrée pour adapter instantanément le planning.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPanicOpen(false)}
                className="p-2 rounded-lg text-[#a39bb5] hover:text-[#F8FAFC]"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => applyPanicExtendFermentation(30)}
                className="w-full text-left rounded-xl bg-[#2A2735] border border-[#343041] hover:border-[#FBBF24]/60 p-4 space-y-1 transition-colors"
              >
                <div className="text-sm font-semibold text-[#F8FAFC] flex items-center justify-between">
                  <span>La pâte n’a pas assez gonflé</span>
                  <span className="font-mono-num text-xs text-[#FBBF24]">+30 min</span>
                </div>
                <p className="text-xs text-[#a39bb5]">
                  Prolonge le minuteur actuel de 30 minutes et décale toutes les étapes suivantes.
                </p>
              </button>

              <button
                type="button"
                onClick={() => applyPanicExtendFermentation(60)}
                className="w-full text-left rounded-xl bg-[#2A2735] border border-[#343041] hover:border-[#E0AAFF]/60 p-4 space-y-1 transition-colors"
              >
                <div className="text-sm font-semibold text-[#F8FAFC] flex items-center justify-between">
                  <span>Pièce froide / levain lent</span>
                  <span className="font-mono-num text-xs text-[#E0AAFF]">+60 min</span>
                </div>
                <p className="text-xs text-[#a39bb5]">
                  Ajoute 1 heure de fermentation et recommande de placer le bol dans un four éteint avec une tasse d’eau chaude.
                </p>
              </button>

              <button
                type="button"
                onClick={applyPanicEmergencyFridge}
                className="w-full text-left rounded-xl bg-[#16151A] border border-dashed border-[#38BDF8]/55 hover:border-[#38BDF8] p-4 space-y-1 transition-colors"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#38BDF8]">
                  <Snowflake className="w-4 h-4" />
                  Je dois partir : blocage d’urgence au frigo (4°C)
                </div>
                <p className="text-xs text-[#a39bb5]">
                  Insère une garde au froid de 12 à 24h pour stopper la fermentation sans perdre la fournée.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
