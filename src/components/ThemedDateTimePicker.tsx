import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, Minus, Plus } from 'lucide-react';

interface ThemedDateTimePickerProps {
  value: string;
  onChange: (nextISO: string) => void;
  ariaLabel?: string;
  className?: string;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const MONTH_NAMES = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
const MONTH_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

const pad = (n: number) => String(n).padStart(2, '0');

function parseISOValue(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (match) {
    const [, y, m, d, hh, mm] = match;
    const parsed = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const fallback = new Date(value);
  return Number.isNaN(fallback.getTime()) ? new Date() : fallback;
}

function toLocalISOString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export const ThemedDateTimePicker: React.FC<ThemedDateTimePickerProps> = ({
  value,
  onChange,
  ariaLabel = 'Choisir la date et l’heure',
  className = '',
}) => {
  const selectedDate = useMemo(() => parseISOValue(value), [value]);
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [open, selectedDate]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 420 && rect.top > 380);
    }
    setOpen((prev) => !prev);
  };

  const today = useMemo(() => new Date(), []);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const startDate = new Date(viewYear, viewMonth, 1 - startOffset);
    const days: Array<{ date: Date; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      days.push({ date: d, inMonth: d.getMonth() === viewMonth });
    }
    return days;
  }, [viewYear, viewMonth]);

  const emitDate = (next: Date) => {
    onChange(toLocalISOString(next));
  };

  const handleSelectDay = (day: Date) => {
    const next = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      selectedDate.getHours(),
      selectedDate.getMinutes(),
      0,
      0
    );
    setViewYear(day.getFullYear());
    setViewMonth(day.getMonth());
    emitDate(next);
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const shiftHours = (delta: number) => {
    const next = new Date(selectedDate);
    next.setHours((next.getHours() + delta + 24) % 24);
    emitDate(next);
  };

  const shiftMinutes = (delta: number) => {
    const next = new Date(selectedDate);
    next.setMinutes((next.getMinutes() + delta + 60) % 60);
    emitDate(next);
  };

  const setMinuteExact = (mm: number) => {
    const next = new Date(selectedDate);
    next.setMinutes(Math.max(0, Math.min(59, mm)));
    emitDate(next);
  };

  const setHourExact = (hh: number) => {
    const next = new Date(selectedDate);
    next.setHours(Math.max(0, Math.min(23, hh)));
    emitDate(next);
  };

  const handleSetNow = () => {
    const now = new Date();
    const rounded = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      now.getHours(),
      Math.ceil(now.getMinutes() / 5) * 5,
      0,
      0
    );
    setViewYear(rounded.getFullYear());
    setViewMonth(rounded.getMonth());
    emitDate(rounded);
  };

  const formattedDisplay = `${pad(selectedDate.getDate())} ${
    MONTH_SHORT[selectedDate.getMonth()]
  } ${selectedDate.getFullYear()} · ${pad(selectedDate.getHours())}:${pad(
    selectedDate.getMinutes()
  )}`;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggleOpen}
        className={`w-full rounded-xl bg-[#16151A] border px-3.5 py-2.5 text-[13px] leading-[18px] font-mono-num min-h-[44px] flex items-center justify-between gap-2 transition-colors focus:outline-none ${
          open
            ? 'border-[#FBBF24]/75 shadow-[0_0_16px_rgba(157,78,221,0.22)] text-[#fbbf23] font-bold'
            : 'border-[#343041] hover:border-[#FBBF24]/55 text-[#FBBF24]'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          <Calendar className="w-4 h-4 text-[#FBBF24] border-[#a39bb5] [&>rect:nth-of-type(1)]:border-[#a39bb5] [&>rect:nth-of-type(1)]:text-[#a39bb5] [&>path:nth-of-type(3)]:text-[#a39bb5] [&>path:nth-of-type(3)]:border-[#a39bb5] shrink-0" />
          <span className="truncate text-[#a39bb5]">{formattedDisplay}</span>
        </span>
        <Clock className="w-3.5 h-3.5 text-[#E0AAFF] shrink-0" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Sélecteur de date et d’heure"
          className={`absolute left-0 z-50 w-[304px] sm:w-[324px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#211F29] border border-[#FBBF24]/35 p-4 shadow-[0_18px_48px_rgba(0,0,0,0.65)] ${
            openUpward ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {/* Month navigation */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#FBBF24]/20">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Mois précédent"
              className="h-8 w-8 rounded-lg bg-[#2A2735] border border-[#343041] text-[#a39bb5] hover:border-[#FBBF24]/55 hover:text-[#fbbf23] flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="font-mono-num font-['JetBrains_Mono'] text-[14px] font-normal text-[#a39bb5] capitalize tracking-wide">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Mois suivant"
              className="h-8 w-8 rounded-lg bg-[#2A2735] border border-[#343041] text-[#a39bb5] hover:border-[#FBBF24]/55 hover:text-[#fbbf23] flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday labels */}
          <div className="grid grid-cols-7 gap-1 pt-3 pb-1.5 text-center">
            {WEEKDAYS.map((wd) => (
              <span
                key={wd}
                className="text-[11px] font-semibold uppercase tracking-wide text-[#a39bb5]"
              >
                {wd}
              </span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map(({ date, inMonth }) => {
              const isSelected = isSameDay(date, selectedDate);
              const isToday = isSameDay(date, today);
              return (
                <button
                  key={`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`}
                  type="button"
                  onClick={() => handleSelectDay(date)}
                  aria-pressed={isSelected}
                  className={`h-8 w-full rounded-lg text-[12px] font-mono-num flex items-center justify-center border transition-colors ${
                    isSelected
                      ? 'bg-[#9D4EDD] border-[#FBBF24] text-[#fbbf23] font-bold shadow-[0_0_12px_rgba(157,78,221,0.45)]'
                      : isToday
                      ? 'bg-[#2A2735] border-[#E0AAFF]/55 text-[#E0AAFF] font-semibold hover:bg-[#9D4EDD]/30 hover:border-[#FBBF24]/60 hover:text-[#fbbf23] hover:font-bold'
                      : inMonth
                      ? 'bg-transparent border-transparent text-[#a39bb5] hover:bg-[#9D4EDD]/25 hover:border-[#FBBF24]/45 hover:text-[#fbbf23] hover:font-bold'
                      : 'bg-transparent border-transparent text-[#a39bb5]/35 hover:bg-[#2A2735] hover:text-[#fbbf23]'
                  }`}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Time picker panel */}
          <div className="mt-3 rounded-xl bg-[#16151A] border border-dashed border-[#FBBF24]/25 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#a39bb5]">
                <Clock className="w-3.5 h-3.5 text-[#E0AAFF]" />
                Heure de dégustation
              </span>
              <span className="font-mono-num text-[13px] font-bold text-[#a39bb5]">
                {pad(selectedDate.getHours())}:{pad(selectedDate.getMinutes())}
              </span>
            </div>

            <div className="flex items-center justify-center gap-2">
              {/* Hour stepper */}
              <div className="inline-flex items-center rounded-lg bg-[#211F29] border border-[#343041] overflow-hidden">
                <button
                  type="button"
                  onClick={() => shiftHours(-1)}
                  aria-label="Heure précédente"
                  className="px-2 py-1.5 text-[#a39bb5] hover:bg-[#9D4EDD]/25 hover:text-[#fbbf23] transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Heure"
                  value={pad(selectedDate.getHours())}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    if (!digits) return;
                    setHourExact(Number(digits.slice(-2)));
                  }}
                  className="w-9 bg-transparent text-center font-mono-num text-[13px] font-bold text-[#a39bb5] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => shiftHours(1)}
                  aria-label="Heure suivante"
                  className="px-2 py-1.5 text-[#a39bb5] hover:bg-[#9D4EDD]/25 hover:text-[#fbbf23] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <span className="font-mono-num font-bold text-[#E0AAFF]">:</span>

              {/* Minute stepper */}
              <div className="inline-flex items-center rounded-lg bg-[#211F29] border border-[#343041] overflow-hidden">
                <button
                  type="button"
                  onClick={() => shiftMinutes(-5)}
                  aria-label="Retirer 5 minutes"
                  className="px-2 py-1.5 text-[#a39bb5] hover:bg-[#9D4EDD]/25 hover:text-[#fbbf23] transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Minutes"
                  value={pad(selectedDate.getMinutes())}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    if (!digits) return;
                    setMinuteExact(Number(digits.slice(-2)));
                  }}
                  className="w-9 bg-transparent text-center font-mono-num text-[13px] font-bold text-[#a39bb5] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => shiftMinutes(5)}
                  aria-label="Ajouter 5 minutes"
                  className="px-2 py-1.5 text-[#a39bb5] hover:bg-[#9D4EDD]/25 hover:text-[#fbbf23] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick minute buttons */}
            <div className="grid grid-cols-4 gap-1.5">
              {[0, 15, 30, 45].map((mm) => {
                const active = selectedDate.getMinutes() === mm;
                return (
                  <button
                    key={mm}
                    type="button"
                    onClick={() => setMinuteExact(mm)}
                    className={`rounded-md py-1 text-[13px] font-mono-num border transition-colors ${
                      active
                        ? 'bg-[#9D4EDD] border-[#FBBF24]/60 text-[#fbbf23] font-bold'
                        : 'bg-[#2A2735] border-[#343041] text-[#a39bb5] hover:border-[#FBBF24]/45 hover:text-[#fbbf23] hover:font-bold'
                    }`}
                  >
                    :{pad(mm)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer actions */}
          <div className="mt-3 pt-2.5 border-t border-[#FBBF24]/20 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleSetNow}
              className="rounded-lg bg-[#2A2735] border border-[#343041] px-3 py-1.5 text-[13px] font-medium text-[#a39bb5] hover:border-[#FBBF24]/50 hover:text-[#fbbf23] hover:font-bold transition-colors"
            >
              Maintenant
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-[#9D4EDD] border border-[#FBBF24]/55 px-3.5 py-1.5 text-[13px] leading-[18px] font-bold text-[#fbbf23] hover:bg-[#A855F7] transition-colors"
            >
              Valider
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
