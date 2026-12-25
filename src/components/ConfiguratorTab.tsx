import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Clock,
  Droplets,
  Flame,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Snowflake,
  Sparkles,
  Sun,
  Thermometer,
  Trash2,
  Wheat,
} from 'lucide-react';
import {
  ADDON_SPECS,
  BASE_TYPE_PRESETS,
  BREAD_SHAPES,
  FLOUR_CATALOG,
} from '../data/flours';
import type {
  AddonId,
  BakingMode,
  BreadBaseType,
  BreadConfig,
  CalculatedRecipe,
  FermentType,
  FlourId,
} from '../types/bread';
import {
  DEFAULT_BREAD_CONFIG,
  formatClockTime,
  formatDuration,
  getShapeSpec,
} from '../utils/breadEngine';
import { ThemedDateTimePicker } from './ThemedDateTimePicker';
import { ThemedSelect } from './ThemedSelect';

interface ConfiguratorTabProps {
  config: BreadConfig;
  recipe: CalculatedRecipe;
  onChange: (next: BreadConfig) => void;
  onStartCooking: () => void;
  onSaveToJournal: () => void;
}

const STEP_SECTIONS = [
  { id: 'A', label: 'Recettes', accent: '#FBBF24' },
  { id: 'B', label: 'Farines', accent: '#E0AAFF' },
  { id: 'C', label: 'Ferment', accent: '#7205c9' },
  { id: 'D', label: 'Eau / t°', accent: '#38BDF8' },
  { id: 'E', label: 'Levées', accent: '#D8B4FE' },
  { id: 'F', label: 'Cuisson', accent: '#FBBF24' },
] as const;



export const ConfiguratorTab: React.FC<ConfiguratorTabProps> = ({
  config,
  recipe,
  onChange,
  onStartCooking,
  onSaveToJournal,
}) => {
  const [activeStep, setActiveStep] = useState<'A' | 'B' | 'C' | 'D' | 'E' | 'F'>('A');
  const [savedNotice, setSavedNotice] = useState(false);
  const [selectedActionBtn, setSelectedActionBtn] = useState<'cook' | 'save' | null>(null);

  const shapeSpec = useMemo(() => getShapeSpec(config.shape), [config.shape]);

  const selectBaseType = (baseType: BreadBaseType) => {
    const preset = BASE_TYPE_PRESETS[baseType];
    onChange({
      ...config,
      baseType,
      flours: preset.defaultFlours.map((f) => ({ ...f })),
      shape: preset.defaultShape,
      quantity: preset.defaultQty,
      unitWeightG: preset.defaultWeightG,
      saltPct: preset.defaultSaltPct,
      manualHydrationOverride: false,
    });
  };

  const toggleAddon = (id: AddonId) => {
    const exists = config.addons.includes(id);
    const nextAddons = exists
      ? config.addons.filter((a) => a !== id)
      : [...config.addons, id];
    onChange({ ...config, addons: nextAddons });
  };

  const updateFlourPct = (index: number, newPct: number) => {
    const clamped = Math.max(5, Math.min(100, newPct));
    const next = config.flours.map((f, i) => ({ ...f }));
    if (next.length === 1) {
      next[0].percentage = 100;
    } else if (next.length === 2) {
      const otherIdx = index === 0 ? 1 : 0;
      next[index].percentage = Math.min(95, clamped);
      next[otherIdx].percentage = 100 - next[index].percentage;
    } else if (next.length === 3) {
      next[index].percentage = Math.min(90, clamped);
      const remaining = 100 - next[index].percentage;
      const otherIndices = [0, 1, 2].filter((i) => i !== index);
      const otherSum = next[otherIndices[0]].percentage + next[otherIndices[1]].percentage || 1;
      const firstShare = Math.max(
        5,
        Math.min(remaining - 5, Math.round((next[otherIndices[0]].percentage / otherSum) * remaining))
      );
      next[otherIndices[0]].percentage = firstShare;
      next[otherIndices[1]].percentage = remaining - firstShare;
    }
    onChange({ ...config, flours: next });
  };

  const addFlour = () => {
    if (config.flours.length >= 3) return;
    const used = new Set(config.flours.map((f) => f.flourId));
    const candidate = FLOUR_CATALOG.find((f) => !used.has(f.id))?.id ?? 'T80';
    const next = config.flours.map((f) => ({
      ...f,
      percentage: Math.max(10, Math.round(f.percentage * 0.85)),
    }));
    const currentSum = next.reduce((s, f) => s + f.percentage, 0);
    next.push({ flourId: candidate, percentage: Math.max(5, 100 - currentSum) });
    onChange({ ...config, flours: next });
  };

  const removeFlour = (idx: number) => {
    if (config.flours.length <= 1) return;
    const filtered = config.flours.filter((_, i) => i !== idx);
    const sum = filtered.reduce((s, f) => s + f.percentage, 0) || 100;
    let running = 0;
    const normalized = filtered.map((f, i) => {
      const pct =
        i === filtered.length - 1 ? 100 - running : Math.round((f.percentage * 100) / sum);
      running += pct;
      return { ...f, percentage: pct };
    });
    onChange({ ...config, flours: normalized });
  };

  const changeFlourId = (idx: number, flourId: FlourId) => {
    const next = config.flours.map((f, i) => (i === idx ? { ...f, flourId } : f));
    onChange({ ...config, flours: next });
  };

  const applyQuickEatingPreset = (hoursFromNow: number, targetHour?: number) => {
    const base = new Date(Date.now() + hoursFromNow * 3600 * 1000);
    if (typeof targetHour === 'number') {
      base.setHours(targetHour, 30, 0, 0);
      if (base.getTime() < Date.now() + 3 * 3600 * 1000) {
        base.setDate(base.getDate() + 1);
      }
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    const iso = `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}T${pad(base.getHours())}:${pad(base.getMinutes())}`;
    onChange({ ...config, targetEatingTimeISO: iso });
  };

  const handleSave = () => {
    setSelectedActionBtn('save');
    onSaveToJournal();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 bg-[#16151A]">
      {/* Inline title row (no fixed top bar) */}
      <div
        className="relative flex flex-col justify-between border-none px-6 py-5 rounded-2xl overflow-hidden bg-[#16151A] shadow-lg h-[251px] mt-0 mb-[-6px]"
      >
        <div
          className="absolute inset-0 bg-cover bg-center pointer-events-none opacity-85"
          style={{
            backgroundImage: 'url("https://panaderias.com.uy/media/notas/pan-casero-960.webp")',
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 35%, rgba(0,0,0,0) 85%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 35%, rgba(0,0,0,0) 85%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#16151A]/20 via-[#16151A]/70 to-[#16151A] pointer-events-none" />
        {/* Subtle celestial corner stars & fine arc inside banner */}
        <svg
          viewBox="0 0 800 250"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M24 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FBBF24" fillOpacity="0.45" />
          <path d="M776 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#E0AAFF" fillOpacity="0.45" />
          <line x1="42" y1="29" x2="180" y2="29" stroke="#FBBF24" strokeOpacity="0.2" strokeWidth="0.75" strokeDasharray="3 5" />
          <line x1="620" y1="29" x2="758" y2="29" stroke="#FBBF24" strokeOpacity="0.2" strokeWidth="0.75" strokeDasharray="3 5" />
        </svg>
        <div className="relative z-10 flex items-start justify-between w-full">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F8FAFC] ml-[6px]">
              Patapain
            </h1>
            <p className="mt-1 ml-[6px] font-['Plus_Jakarta_Sans'] text-[15px] leading-[20px] text-[#e2dcf0] font-bold">
              Simulateur de panification · rétroplanning inversé
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => onChange(DEFAULT_BREAD_CONFIG)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735]/90 border border-[#FBBF24]/30 px-3.5 py-2 pr-[12px] pb-[8px] mr-0 text-[13px] leading-[18px] font-bold text-[#a39bb5] hover:border-[#FBBF24]/70 transition-colors min-h-[40px]"
              title="Réinitialiser la recette"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#FBBF24] bg-[#2a2735] border-[#fffffd] [&>path:nth-of-type(2)]:bg-[#a39bb5]" />
              Réinitialiser
            </button>
          </div>
        </div>

        {/* Step switcher tabs inside banner frame */}
        <div
          className="relative z-10 flex items-center gap-1.5 overflow-x-auto px-0 pt-0 pb-[4px] ml-[10px] mr-0 mb-[-24px] no-scrollbar mt-4"
          role="tablist"
          aria-label="Étapes du configurateur"
        >
          {STEP_SECTIONS.map((s) => {
            const active = activeStep === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveStep(s.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl whitespace-nowrap shrink-0 transition-colors min-h-[44px] ${
                  active
                    ? 'bg-[#9D4EDD] border border-[#FBBF24]/50 text-[13px] leading-[18px] text-[#fbbf23] font-bold'
                    : 'bg-[#211F29]/90 text-[#a39bb5] text-[14px] leading-[20px] font-semibold border border-[#343041] hover:border-[#FBBF24]/35 hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-column responsive layout */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Configurator A-F */}
        <div className="lg:col-span-7 space-y-5">
          {/* Step A: Projet */}
          {activeStep === 'A' && (
            <section className="rounded-2xl bg-[#211F29] border-none p-5 space-y-6">
              <div className="flex items-center gap-3 border-b border-[#FBBF24]/20 pb-3">
                <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#FBBF24]/45 text-[#FBBF24] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <p className="text-[#a39bb5] text-[14px] font-bold leading-[20px]">
                  Choisissez votre base de pain, les ajouts éventuels et le format de façonnage
                </p>
              </div>

              {/* Base bread type */}
              <div className="space-y-2.5 bg-[#16151A] border border-dashed border-[#343041] p-4 rounded-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.keys(BASE_TYPE_PRESETS) as BreadBaseType[]).map((key) => {
                    const item = BASE_TYPE_PRESETS[key];
                    const selected = config.baseType === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => selectBaseType(key)}
                        className={`text-left rounded-xl p-3.5 border transition-colors min-h-[44px] ${
                          key === 'complet' ? 'w-[365px] max-w-full ' : ''
                        }${
                          selected
                            ? 'bg-[#2A2735] border-[#FBBF24]/55 text-[#F8FAFC] shadow-[0_0_16px_rgba(157,78,221,0.16)]'
                            : 'bg-[#16151A]/60 border-[#343041] text-[#F8FAFC]/85 hover:border-[#9D4EDD]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] leading-[20px] font-semibold text-[#a39bb5] truncate">{item.label}</span>
                          {selected && <span className="text-[12px] leading-[18px] font-bold text-[#FBBF24] shrink-0">Actif</span>}
                        </div>
                        <p className="mt-1.5 font-normal text-[13px] leading-[20px] text-[#a39bb5]">
                          {item.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Simple vs Composed */}
              <div className="space-y-3 pt-2 border-none">
                <div className="flex items-center justify-between gap-4 rounded-xl bg-[#16151A]/75 border border-[#343041] px-4 py-3">
                  <div>
                    <span className="text-[14px] leading-[20px] font-bold text-[#a39bb5]">Pain composé</span>
                    <p className="font-normal text-[13px] leading-[20px] text-[#a39bb5] pt-[3px]">
                      Ajoutez des ingrédients secs ou humides avec recalcul automatique de l’hydratation
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl bg-[#16151A] p-1 border border-[#FBBF24]/25 shrink-0">
                    <button
                      type="button"
                      onClick={() => onChange({ ...config, isComposed: false })}
                      className={`px-3 py-1.5 rounded-lg text-[13px] leading-[18px] transition-colors min-h-[36px] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                        !config.isComposed
                          ? 'bg-[#9D4EDD] text-[#fbbf23] font-bold'
                          : 'text-[#a39bb5] font-semibold'
                      }`}
                    >
                      Simple
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ ...config, isComposed: true })}
                      className={`px-3 py-1.5 rounded-lg text-[13px] leading-[18px] transition-colors min-h-[36px] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                        config.isComposed
                          ? 'bg-[#9D4EDD] text-[#fbbf23] font-bold'
                          : 'text-[#a39bb5] font-semibold'
                      }`}
                    >
                      Composé
                    </button>
                  </div>
                </div>

                {config.isComposed && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {ADDON_SPECS.map((addon) => {
                      const active = config.addons.includes(addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => toggleAddon(addon.id)}
                          className={`text-left rounded-xl p-3 border transition-colors min-h-[44px] ${
                            active
                              ? 'bg-[#2A2735] border-[#FBBF24]/45 text-[#F8FAFC]'
                              : 'bg-[#16151A]/50 border-[#343041] text-[#a39bb5] hover:border-[#9D4EDD]/40 hover:text-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] leading-[18px] font-semibold text-[#a39bb5]">{addon.name}</span>
                            <span
                              className={`font-mono-num text-[13px] leading-[18px] ${
                                addon.hydrationAdjustmentPct >= 0 ? 'text-[#38BDF8]' : 'text-[#FBBF24]'
                              }`}
                            >
                              {addon.hydrationAdjustmentPct >= 0
                                ? `+${addon.hydrationAdjustmentPct}% eau`
                                : `${addon.hydrationAdjustmentPct}% eau`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Shape & Weight */}
              <div className="space-y-4 pt-2 border-none">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {BREAD_SHAPES.map((s) => {
                    const active = config.shape === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...config,
                            shape: s.id,
                            quantity: s.defaultQty,
                            unitWeightG: s.defaultWeightG,
                          })
                        }
                        className={`px-3 py-2.5 rounded-xl text-[13px] leading-[18px] border transition-colors min-h-[44px] whitespace-nowrap hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                          active
                            ? 'bg-[#9D4EDD] text-[#fbbf23] font-bold border-[#FBBF24]/55'
                            : 'bg-[#16151A] text-[#a39bb5] font-semibold border-[#343041] hover:border-[#E0AAFF]/40'
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="rounded-xl bg-[#2A2735] border border-[#343041] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[13px] leading-[20px] font-bold text-[#a39bb5]">Quantité</span>
                      <span className="font-mono-num text-[13px] leading-[18px] font-semibold text-[#a39bb5] pr-[3px]">
                        {config.quantity} pièce{config.quantity > 1 ? 's' : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={12}
                      value={config.quantity}
                      onChange={(e) => onChange({ ...config, quantity: Number(e.target.value) })}
                      className="chrome-slider w-full"
                      aria-label="Quantité de pains"
                    />
                  </div>

                  <div className="rounded-xl bg-[#2A2735] border border-[#343041] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[13px] leading-[20px] font-bold text-[#a39bb5]">Poids unitaire</span>
                      <span className="font-mono-num text-[13px] leading-[18px] font-semibold text-[#a39bb5] pl-[0px] pr-[3px]">
                        {config.unitWeightG} g
                      </span>
                    </div>
                    <input
                      type="range"
                      min={shapeSpec.minWeightG}
                      max={shapeSpec.maxWeightG}
                      step={10}
                      value={config.unitWeightG}
                      onChange={(e) => onChange({ ...config, unitWeightG: Number(e.target.value) })}
                      className="chrome-slider w-full"
                      aria-label="Poids unitaire"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Step B: Les Farines */}
          {activeStep === 'B' && (
            <section className="rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#FBBF24]/20 pb-3.5">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#FBBF24]/45 text-[#FBBF24] flex items-center justify-center shrink-0">
                    <Wheat className="w-4 h-4" />
                  </span>
                  <p className="font-bold text-sm text-[#a39bb5]">
                    Assemblez jusqu’à trois farines. L’hydratation idéale s’ajuste selon l’absorption
                  </p>
                </div>
                {config.flours.length < 3 && (
                  <button
                    type="button"
                    onClick={addFlour}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#FBBF24]/40 px-3 py-2 text-xs font-semibold text-[#FBBF24] hover:bg-[#FBBF24]/15 whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter farine
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {config.flours.map((item, idx) => {
                  const flourSpec = FLOUR_CATALOG.find((f) => f.id === item.flourId);
                  return (
                    <div
                      key={`${item.flourId}-${idx}`}
                      className="rounded-xl bg-[#2A2735] border border-[#343041] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className="h-7 w-7 rounded-full border border-[#FBBF24]/45 bg-[#16151A] flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-[#343041]"
                            style={{ backgroundColor: flourSpec?.colorHex ?? '#E0AAFF' }}
                          />
                        </span>
                        <ThemedSelect
                          value={item.flourId}
                          onChange={(val) => changeFlourId(idx, val as FlourId)}
                          ariaLabel={`Farine ${idx + 1}`}
                          className="flex-1 min-w-0"
                          triggerClassName="bg-[#16151A] rounded-lg px-3 py-2 text-[13px] leading-[20px] font-medium min-h-[44px]"
                          chevronClassName="text-[#ffffff]"
                          options={FLOUR_CATALOG.map((f) => ({
                            value: f.id,
                            label: `${f.name} · ${f.strengthW}`,
                            dotColor: f.colorHex,
                          }))}
                        />
                        {config.flours.length > 1 && (
                          <span className="font-mono-num text-[13px] leading-[20px] font-bold text-[#a39bb5] w-14 text-right">
                            {item.percentage}%
                          </span>
                        )}
                        {config.flours.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeFlour(idx)}
                            className="p-2 rounded-lg text-[#a39bb5] hover:text-[#FBBF24] hover:bg-[#16151A] min-h-[40px] min-w-[40px] flex items-center justify-center"
                            aria-label="Retirer cette farine"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {config.flours.length > 1 && (
                        <input
                          type="range"
                          min={5}
                          max={95}
                          step={5}
                          value={item.percentage}
                          onChange={(e) => updateFlourPct(idx, Number(e.target.value))}
                          className="chrome-slider w-full"
                          aria-label={`Pourcentage ${item.flourId}`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Hydration control */}
              <div className="rounded-xl bg-[#16151A] border border-dashed border-[#38BDF8]/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[#16151A]">
                  <div className="flex items-center gap-3">
                    <span className="h-8 w-8 rounded-full bg-[#38BDF8]/12 border border-[#38BDF8]/45 text-[#38BDF8] flex items-center justify-center shrink-0">
                      <Droplets className="w-4 h-4" />
                    </span>
                    <div>
                      <span className="text-sm font-bold text-[#a39bb5]">
                        Taux d’hydratation
                      </span>
                      <p className="text-[13px] leading-[20px] font-normal text-[#a39bb5]">
                        Recommandé pour ce mélange :{' '}
                        <span className="font-mono-num text-[13px] text-[#a39bb5] font-semibold">
                          {recipe.recommendedHydrationPct}%
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex rounded-xl bg-[#211F29] p-1 border border-[#343041]">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...config,
                          manualHydrationOverride: false,
                          hydrationPct: recipe.recommendedHydrationPct,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-[13px] leading-[18px] transition-colors min-h-[36px] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                        !config.manualHydrationOverride
                          ? 'bg-[#9D4EDD] text-[#fbbf23] font-bold'
                          : 'text-[#a39bb5] font-semibold'
                      }`}
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...config,
                          manualHydrationOverride: true,
                          hydrationPct: recipe.effectiveHydrationPct,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-[13px] leading-[18px] transition-colors min-h-[36px] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                        config.manualHydrationOverride
                          ? 'bg-[#9D4EDD] text-[#fbbf23] font-bold'
                          : 'text-[#a39bb5] font-semibold'
                      }`}
                    >
                      Mode Expert
                    </button>
                  </div>
                </div>

                {/* Graduated fluorescence hydration tube */}
                <div className="space-y-1.5 pt-0.5" aria-hidden="true">
                  <div className="relative h-3 w-full rounded-full bg-[#211F29] border border-[#FBBF24]/30 overflow-hidden">
                    <div
                      className="h-full bg-[#38BDF8] transition-all duration-300 shadow-[0_0_12px_rgba(56,189,248,0.45)]"
                      style={{
                        width: `${Math.max(4, Math.min(100, ((recipe.effectiveHydrationPct - 50) / 45) * 100))}%`,
                      }}
                    />
                    <div className="absolute inset-0 flex justify-between px-[10%] pointer-events-none">
                      {[60, 70, 80, 90].map((mark) => (
                        <span key={mark} className="h-full w-px bg-[#16151A]/75" />
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-between font-mono-num text-[#a39bb5] px-0.5">
                    <span className="text-[12px]">50%</span>
                    <span className="text-[12px]">60%</span>
                    <span className="text-[12px]">70%</span>
                    <span className="text-[12px]">80%</span>
                    <span className="text-[12px] px-0 mx-0 mr-1">90%</span>
                  </div>
                </div>

                {config.manualHydrationOverride && (
                  <div className="space-y-2 pt-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[14px] leading-[20px] font-bold text-[#a39bb5]">Hydratation manuelle</span>
                      <span className="font-mono-num font-['JetBrains_Mono'] text-[14px] leading-[20px] font-semibold text-[#a39bb5] mr-1">
                        {config.hydrationPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={52}
                      max={92}
                      value={config.hydrationPct}
                      onChange={(e) => onChange({ ...config, hydrationPct: Number(e.target.value) })}
                      className="chrome-slider cyan-slider w-full"
                      aria-label="Hydratation manuelle"
                    />
                  </div>
                )}
              </div>

              {/* Salt */}
              <div className="rounded-xl bg-[#2A2735] border border-[#FBBF24]/25 p-4 space-y-2">
                <div className="flex justify-between text-[13px] leading-[18px]">
                  <span className="text-[14px] leading-[20px] font-bold text-[#a39bb5]">Taux de sel</span>
                  <span className="font-mono-num text-[13px] leading-[20px] font-semibold text-[#a39bb5]">
                    {config.saltPct.toFixed(1)}% ({recipe.ingredients.saltG} g)
                  </span>
                </div>
                <input
                  type="range"
                  min={1.4}
                  max={2.4}
                  step={0.1}
                  value={config.saltPct}
                  onChange={(e) => onChange({ ...config, saltPct: Number(e.target.value) })}
                  className="chrome-slider w-full"
                  aria-label="Pourcentage de sel"
                />
              </div>
            </section>
          )}

          {/* Step C: Agent de Fermentation */}
          {activeStep === 'C' && (
            <section className="rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-5">
              <div className="flex items-center gap-3 border-b border-[#FBBF24]/20 pb-3.5">
                <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#E0AAFF]/45 text-[#E0AAFF] flex items-center justify-center shrink-0">
                  <Moon className="w-4 h-4" />
                </span>
                <p className="text-sm font-bold text-[#a39bb5]">
                  Le dosage en grammes s’adapte automatiquement à la durée et ajoute l’étape préalable si nécessaire
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'levure_fraiche', label: 'Levure fraîche', sub: 'Cube boulanger' },
                    { id: 'levure_seche_active', label: 'Levure sèche active', sub: 'À réhydrater' },
                    { id: 'levure_seche_instantanee', label: 'Levure instantanée', sub: 'Direct farine' },
                    { id: 'levain_liquide', label: 'Levain liquide', sub: '100% hydratation' },
                    { id: 'levain_dur', label: 'Levain dur', sub: '50% hydratation' },
                    { id: 'levain_deshydrate', label: 'Levain déshydraté', sub: 'Poudre active' },
                    { id: 'poolish', label: 'Poolish', sub: 'Pré-ferment 12h' },
                    { id: 'biga', label: 'Biga italienne', sub: 'Pré-ferment 14h' },
                    { id: 'pate_fermentee', label: 'Pâte fermentée', sub: 'Vieille pâte 12h' },
                  ] as Array<{ id: FermentType; label: string; sub: string }>
                ).map((item) => {
                  const active = config.fermentType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChange({ ...config, fermentType: item.id })}
                      className={`text-left rounded-xl p-3.5 border transition-colors min-h-[44px] ${
                        active
                          ? 'bg-[#2A2735] border-[#FBBF24]/50 text-[#F8FAFC]'
                          : 'bg-[#16151A]/60 border-[#343041] text-[#F8FAFC]/85 hover:border-[#9D4EDD]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] leading-[20px] font-semibold text-[#a39bb5]">{item.label}</span>
                      </div>
                      <div className="mt-0.5 text-[13px] leading-[20px] text-[#a39bb5]">{item.sub}</div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl bg-[#2A2735] border border-[#343041] p-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[14px] leading-[18px] font-bold text-[#a39bb5]">Durée cible du pointage</span>
                  <span className="font-mono-num text-[13px] leading-[18px] font-semibold text-[#a39bb5]">
                    {config.fermentDurationHours} h (dosage : {recipe.ingredients.fermentWeightG} g)
                  </span>
                </div>
                <input
                  type="range"
                  min={1.5}
                  max={8}
                  step={0.5}
                  value={config.fermentDurationHours}
                  onChange={(e) =>
                    onChange({ ...config, fermentDurationHours: Number(e.target.value) })
                  }
                  className="chrome-slider w-full"
                  aria-label="Durée de pointage"
                />
              </div>

              {recipe.ingredients.prefermentDetails && (
                <div className="rounded-xl bg-[#16151A] border border-dashed border-[#E0AAFF]/45 p-4 text-xs text-[#F8FAFC] space-y-1">
                  <div className="text-[13px] leading-[20px] font-semibold text-[#E0AAFF]">
                    Étape préalable ajoutée au planning : {recipe.ingredients.prefermentDetails.name}
                  </div>
                  <p className="text-[13px] leading-[20px] text-[#a39bb5]">
                    Préparation {recipe.ingredients.prefermentDetails.leadHours}h avant le pétrissage avec{' '}
                    <span className="font-['Plus_Jakarta_Sans'] text-[#a39bb5] font-semibold">
                      {recipe.ingredients.prefermentDetails.flourG} g
                    </span>{' '}
                    de farine et{' '}
                    <span className="font-['Plus_Jakarta_Sans'] text-[#a39bb5] font-semibold">
                      {recipe.ingredients.prefermentDetails.waterG} g
                    </span>{' '}
                    d’eau
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Step D: Eau & Température de Base */}
          {activeStep === 'D' && (
            <section className="rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-5">
              <div className="flex items-center gap-3 border-b border-[#FBBF24]/20 pb-3.5">
                <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#38BDF8]/45 text-[#38BDF8] flex items-center justify-center shrink-0">
                  <Thermometer className="w-4 h-4" />
                </span>
                <p className="text-sm font-bold text-[#a39bb5]">
                  Calculez la température exacte de l’eau de coulage pour viser une pâte à 24°C
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#2A2735] border border-[#343041] p-4 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-[14px] leading-[18px] font-bold text-[#a39bb5]">Température ambiante</span>
                    <span className="font-mono-num text-[13px] leading-[18px] font-semibold text-[#a39bb5]">
                      {config.ambientTempC} °C
                    </span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={32}
                    value={config.ambientTempC}
                    onChange={(e) => onChange({ ...config, ambientTempC: Number(e.target.value) })}
                    className="chrome-slider cyan-slider w-full"
                    aria-label="Température ambiante"
                  />
                </div>

                <div className="rounded-xl bg-[#2A2735] border border-[#343041] p-4 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-[14px] leading-[18px] font-bold text-[#a39bb5]">Température de la farine</span>
                    <span className="font-mono-num text-[13px] leading-[18px] font-semibold text-[#a39bb5]">
                      {config.flourTempC} °C
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={28}
                    value={config.flourTempC}
                    onChange={(e) => onChange({ ...config, flourTempC: Number(e.target.value) })}
                    className="chrome-slider w-full"
                    aria-label="Température farine"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[13px] leading-[27px] font-bold text-[#a39bb5]">Mode de pétrissage (échauffement)</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'manuel', label: 'Manuel (+4°C)' },
                      { id: 'robot', label: 'Robot (+9°C)' },
                      { id: 'sans_petrissage', label: 'Sans pétrissage' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChange({ ...config, kneadingMethod: m.id })}
                      className={`px-3 py-2.5 rounded-xl text-[13px] leading-[18px] border transition-colors min-h-[44px] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                        config.kneadingMethod === m.id
                          ? 'bg-[#9D4EDD] text-[#fbbf23] font-bold border-[#FBBF24]/55'
                          : 'bg-[#16151A]/60 text-[#a39bb5] font-semibold border-[#343041] hover:border-[#FBBF24]/35'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[13px] leading-[27px] font-bold text-[#a39bb5]">Température de l’eau</span>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'auto', label: 'Idéale (Auto)' },
                      { id: 'froide', label: 'Froide' },
                      { id: 'tiede', label: 'Tiède' },
                      { id: 'chaude', label: 'Chaude' },
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onChange({ ...config, waterPreset: w.id })}
                      className={`px-2.5 py-2.5 rounded-xl text-[13px] leading-[18px] border transition-colors min-h-[44px] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold ${
                        config.waterPreset === w.id
                          ? 'bg-[#9D4EDD] text-[#fbbf23] font-bold border-[#FBBF24]/55'
                          : 'bg-[#16151A]/60 text-[#a39bb5] font-semibold border-[#343041] hover:border-[#FBBF24]/35'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative rounded-xl bg-[#16151A] border border-dashed border-[#38BDF8]/50 p-4 flex items-center gap-4">
                <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#211F29] border border-[#FBBF24]/40 text-[#38BDF8] shrink-0">
                  <svg viewBox="0 0 48 48" className="absolute inset-0 w-full h-full" aria-hidden="true">
                    <circle cx="24" cy="24" r="20" fill="none" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 3" />
                  </svg>
                  <Thermometer className="w-5 h-5 relative z-10" />
                </div>
                <div>
                  <div className="text-[13px] leading-[20px] font-normal text-[#F8FAFC]">
                    Eau de coulage idéale :{' '}
                    <span className="font-['Plus_Jakarta_Sans'] text-[#f8fafc] font-normal">{recipe.idealWaterTempC} °C</span>
                  </div>
                  <p className="mt-0.5 text-[13px] leading-[20px] text-[#a39bb5]">
                    {recipe.waterTempAdvice}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Step E: Scénario de Fermentation */}
          {activeStep === 'E' && (
            <section className="rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-5">
              <div className="flex items-center gap-3 border-b border-[#FBBF24]/20 pb-3.5">
                <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#D8B4FE]/45 text-[#D8B4FE] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </span>
                <p className="text-[14px] leading-[20px] font-bold text-[#a39bb5]">
                  Organisez le rythme entre pointage en masse, apprêt et pousse lente au réfrigérateur
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onChange({ ...config, fermentationMode: '2_levees' })}
                  className={`text-left rounded-xl p-4 border min-h-[44px] ${
                    config.fermentationMode === '2_levees'
                      ? 'bg-[#2A2735] border-[#FBBF24]/50'
                      : 'bg-[#16151A]/60 border-[#343041] hover:border-[#9D4EDD]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[14px] leading-[20px] font-bold text-[#a39bb5]">Deux levées classiques</div>
                    <span className="font-mono-num text-[0px] leading-[20px] text-[#a39bb5]">II phases</span>
                  </div>
                  <p className="mt-1 text-[13px] leading-[20px] text-[#a39bb5]">
                    Pointage en masse et rabats puis façonnage et apprêt. Arômes et alvéolage optimaux
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...config, fermentationMode: '1_levee' })}
                  className={`text-left rounded-xl p-4 border min-h-[44px] ${
                    config.fermentationMode === '1_levee'
                      ? 'bg-[#2A2735] border-[#FBBF24]/50'
                      : 'bg-[#16151A]/60 border-[#343041] hover:border-[#9D4EDD]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[14px] leading-[20px] font-bold text-[#a39bb5]">Une levée rapide</div>
                    <span className="font-mono-num text-[0px] leading-[20px] text-[#a39bb5]">I phase</span>
                  </div>
                  <p className="mt-1 text-[13px] leading-[20px] text-[#a39bb5]">
                    Façonnage direct après pétrissage et pousse unique avant cuisson
                  </p>
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'ambiante', label: 'Ambiante', sub: `${config.ambientTempC}°C`, icon: Sun, color: '#FBBF24' },
                      { id: 'etuve', label: 'Étuve / Four lumière', sub: '26–28°C', icon: Flame, color: '#E0AAFF' },
                      { id: 'froid', label: 'Blocage au froid', sub: 'Frigo 4°C (12–18h)', icon: Snowflake, color: '#38BDF8' },
                    ] as const
                  ).map((env) => {
                    const EnvIcon = env.icon;
                    const active = config.fermentationEnv === env.id;
                    return (
                      <button
                        key={env.id}
                        type="button"
                        onClick={() => onChange({ ...config, fermentationEnv: env.id })}
                        className={`text-left rounded-xl p-3.5 border min-h-[44px] ${
                          active
                            ? 'bg-[#2A2735] border-[#FBBF24]/45'
                            : 'bg-[#16151A]/60 border-[#343041] hover:border-[#9D4EDD]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[13px] leading-[18px] font-medium text-[#a39bb5]">{env.label}</div>
                          <EnvIcon className="w-4 h-4 shrink-0" style={{ color: env.color }} />
                        </div>
                        <div className="mt-1 text-[13px] leading-[20px] text-[#a39bb5] font-mono-num">{env.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {config.fermentationEnv === 'froid' && config.fermentationMode === '2_levees' && (
                <div className="rounded-xl bg-[#16151A] border border-dashed border-[#38BDF8]/45 p-4 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-[13px] leading-[27px] font-bold text-[#a39bb5]">Durée au réfrigérateur (4°C)</span>
                    <span className="font-mono-num text-[13px] leading-[18px] font-semibold text-[#a39bb5]">
                      {config.coldProofHours} heures
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={18}
                    step={1}
                    value={config.coldProofHours}
                    onChange={(e) => onChange({ ...config, coldProofHours: Number(e.target.value) })}
                    className="chrome-slider lavender-slider w-full"
                    aria-label="Durée au froid"
                  />
                </div>
              )}
            </section>
          )}

          {/* Step F: Cuisson */}
          {activeStep === 'F' && (
            <section className="rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-5">
              <div className="flex items-center gap-3 border-b border-[#FBBF24]/20 pb-3.5">
                <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#FBBF24]/50 text-[#FBBF24] flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" />
                </span>
                <p className="text-sm font-bold text-[#a39bb5]">
                  Adapte la température, le temps et les gestes (couvercle, buée, retournement)
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'four_statique', label: 'Four statique (voûte/sole)', sub: 'Chaleur douce idéale', color: '#FBBF24' },
                    { id: 'four_chaleur_tournante', label: 'Four chaleur tournante', sub: '-15°C automatique', color: '#E0AAFF' },
                    { id: 'cocotte_prechauffee', label: 'Cocotte préchauffée', sub: 'Fonte / Pyrex brûlante', color: '#FBBF24' },
                    { id: 'cocotte_froide', label: 'Cocotte départ à froid', sub: 'Sans préchauffage', color: '#38BDF8' },
                    { id: 'air_fryer', label: 'Air Fryer', sub: '-20°C + retournement mi-cuisson', color: '#9D4EDD' },
                  ] as Array<{ id: BakingMode; label: string; sub: string; color: string }>
                ).map((mode, modeIdx) => {
                  const active = config.bakingMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChange({ ...config, bakingMode: mode.id })}
                      className={`text-left rounded-xl p-3.5 border min-h-[44px] ${
                        active
                          ? 'bg-[#2A2735] border-[#FBBF24]/50'
                          : 'bg-[#16151A]/60 border-[#343041] hover:border-[#9D4EDD]/40'
                      }`}
                    >
                      <div
                        className={`text-[13px] leading-[20px] text-[#a39bb5] ${
                          modeIdx < 2 ? 'font-normal' : 'font-semibold'
                        }`}
                      >
                        {mode.label}
                      </div>
                      <div className="mt-0.5 text-[13px] leading-[20px] text-[#a39bb5]">
                        {mode.sub}
                      </div>
                    </button>
                  );
                })}
              </div>

              {(config.bakingMode === 'four_statique' || config.bakingMode === 'four_chaleur_tournante') && (
                <div className="space-y-4 pt-2 border-none">
                  <button
                    type="button"
                    onClick={() => onChange({ ...config, steamInjection: !config.steamInjection })}
                    className={`w-full flex items-center justify-between rounded-xl p-3.5 border min-h-[44px] ${
                      config.steamInjection
                        ? 'bg-[#2A2735] border-[#38BDF8]/55 text-[#F8FAFC]'
                        : 'bg-[#16151A]/60 border-[#343041] text-[#a39bb5]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-[14px] leading-[18px] font-bold text-[#a39bb5]">
                      <Droplets className="w-4 h-4 text-[#38BDF8]" />
                      Coup de buée au démarrage
                    </span>
                    <span className={`text-[13px] leading-[18px] font-semibold ${config.steamInjection ? 'text-[#38BDF8]' : 'text-[#a39bb5]'}`}>
                      {config.steamInjection ? 'Activé' : 'Désactivé'}
                    </span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Rétroplanning inversé card */}
          <section className="rounded-2xl bg-[#211F29] border-none p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FBBF24]/20 pb-3.5">
              <div className="flex items-center gap-3">
                <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#FBBF24]/45 text-[#FBBF24] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-[14px] leading-[20px] font-bold text-[#a39bb5]">
                    Rétroplanning inversé
                  </h3>
                  <p className="text-[13px] leading-[20px] font-normal text-[#a39bb5] pt-[2px]">
                    Indiquez l’heure à laquelle vous souhaitez déguster votre pain
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyQuickEatingPreset(6)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2A2735] border border-[#343041] text-[13px] leading-[18px] font-normal text-[#a39bb5] hover:border-[#FBBF24]/40 hover:text-[#FBBF24] min-h-[36px]"
                >
                  Ce soir
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickEatingPreset(18, 8)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2A2735] border border-[#343041] text-[13px] leading-[18px] font-normal text-[#a39bb5] hover:border-[#E0AAFF]/40 hover:text-[#E0AAFF] min-h-[36px]"
                >
                  <span style={{ backgroundColor: '#2a2735' }}>Demain 08h30</span>
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickEatingPreset(22, 12)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2A2735] border border-[#343041] text-[13px] leading-[18px] font-normal text-[#a39bb5] hover:border-[#38BDF8]/40 hover:text-[#38BDF8] min-h-[36px]"
                >
                  <span style={{ backgroundColor: '#2a2735' }}>Demain 12h30</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="block">
                <ThemedDateTimePicker
                  value={config.targetEatingTimeISO}
                  onChange={(nextISO) => onChange({ ...config, targetEatingTimeISO: nextISO })}
                  ariaLabel="Heure de dégustation souhaitée"
                />
              </div>
              <div className="rounded-xl bg-[#16151A] border border-dashed border-[#FBBF24]/35 px-4 py-2.5 flex items-center justify-between gap-2 min-h-[44px] font-normal text-[13px]">
                <span className="text-[13px] leading-[18px] font-normal text-[#a39bb5]">Début exact</span>
                <span className="font-mono-num text-[13px] leading-[18px] font-bold text-[#a39bb5]">
                  {formatClockTime(recipe.startTimestamp)}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Right: Live Recipe Card & Baker's Math */}
        <aside className="lg:col-span-5 lg:sticky lg:top-5 space-y-4">
          <div className="rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 overflow-hidden">
            <div className="relative h-56 w-full bg-[#16151A]">
              <img
                src={recipe.coverImage}
                alt={recipe.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover bg-[#16151A] border-none"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#211F29] via-[#211F29]/40 to-transparent" />
              {/* Subtle tarot corner stars */}
              <svg viewBox="0 0 360 120" className="pointer-events-none absolute top-2 inset-x-2 w-[calc(100%-16px)] h-12 opacity-75" aria-hidden="true">
                <path d="M12 10l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#FBBF24" fillOpacity="0.6" />
                <path d="M348 10l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#E0AAFF" fillOpacity="0.6" />
              </svg>
              <div className="absolute bottom-3 left-4 right-4">
                <h2 className="text-[21px] leading-[32px] font-bold text-[#e2dcf0] pl-[14px]">{recipe.title}</h2>
                <p className="pl-[14px] text-[15px] leading-[20px] text-[#c1bdcc] font-bold mt-0.5">{recipe.subtitle}</p>
              </div>
            </div>

            <div className="p-5 space-y-5 border-none">
              {/* Key baker's metrics */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-[#2A2735] border border-[#38BDF8]/25 p-3">
                  <Droplets className="w-4 h-4 text-[#38BDF8] mx-auto" />
                  <div className="mt-1 font-mono-num text-[13px] leading-[20px] font-normal text-[#a39bb5]">
                    {recipe.effectiveHydrationPct}%
                  </div>
                  <div className="text-[13px] leading-[18px] font-normal text-[#a39bb5]">Hydratation</div>
                </div>
                <div className="rounded-xl bg-[#2A2735] border border-[#38BDF8]/25 p-3">
                  <Thermometer className="w-4 h-4 text-[#38BDF8] mx-auto" />
                  <div className="mt-1 font-mono-num text-[13px] leading-[20px] font-normal text-[#a39bb5]">
                    {recipe.idealWaterTempC}°C
                  </div>
                  <div className="text-[13px] leading-[18px] font-normal text-[#a39bb5]">Eau coulage</div>
                </div>
                <div className="rounded-xl bg-[#2A2735] border border-[#FBBF24]/25 p-3">
                  <Flame className="w-4 h-4 text-[#FBBF24] mx-auto" />
                  <div className="mt-1 font-mono-num text-[13px] leading-[20px] font-normal text-[#a39bb5]">
                    {recipe.bakingTempC}°C · {recipe.bakingMinutes}m
                  </div>
                  <div className="text-[13px] leading-[18px] font-normal text-[#a39bb5]">Cuisson</div>
                </div>
              </div>

              {/* Ingredients list */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[#a39bb5]">
                  <span className="font-bold flex items-center gap-1.5 pl-[14px] text-[14px] leading-[20px] text-[#a39bb5]">
                    <Wheat className="w-3.5 h-3.5 text-[#FBBF24]" />
                    Feuille de pesée
                  </span>
                  <span className="font-mono-num text-[13px] leading-[20px] font-bold pr-[14px] text-[#a39bb5]">
                    {recipe.ingredients.totalDoughWeightG} g total
                  </span>
                </div>
                <div className="divide-y divide-[#343041] rounded-xl bg-[#16151A] border border-dashed border-[#FBBF24]/30 px-3.5">
                  {recipe.ingredients.flours.map((f) => (
                    <div key={f.flourId} className="py-2.5 flex items-center justify-between text-[13px] leading-[18px] bg-[#16151A]">
                      <span className="flex items-center gap-2 text-[#a39bb5]">
                        {f.name}
                      </span>
                      <span className="font-mono-num font-semibold text-[#a39bb5]">{f.weightG} g</span>
                    </div>
                  ))}
                  <div className="py-2.5 flex items-center justify-between text-[13px] leading-[18px] bg-[#16151A]">
                    <span className="flex items-center gap-2 text-[#a39bb5]">
                      Eau à {recipe.idealWaterTempC}°C
                    </span>
                    <span className="font-mono-num font-semibold text-[#a39bb5]">
                      {recipe.ingredients.waterG} g
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between text-[13px] leading-[18px] bg-[#16151A]">
                    <span className="flex items-center gap-2 text-[#a39bb5]">
                      {recipe.ingredients.fermentLabel}
                    </span>
                    <span className="font-mono-num font-semibold text-[#a39bb5]">
                      {recipe.ingredients.fermentWeightG} g
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between text-[13px] leading-[18px] bg-[#16151A]">
                    <span className="flex items-center gap-2 text-[#a39bb5]">
                      Sel fin
                    </span>
                    <span className="font-mono-num font-semibold text-[#a39bb5]">
                      {recipe.ingredients.saltG} g
                    </span>
                  </div>
                  {recipe.ingredients.oilOrButterG && (
                    <div className="py-2.5 flex items-center justify-between text-[13px] leading-[18px] bg-[#16151A]">
                      <span className="flex items-center gap-2 text-[#a39bb5]">
                        Beurre doux / Huile
                      </span>
                      <span className="font-mono-num font-semibold text-[#a39bb5]">
                        {recipe.ingredients.oilOrButterG} g
                      </span>
                    </div>
                  )}
                  {recipe.ingredients.sugarG && (
                    <div className="py-2.5 flex items-center justify-between text-[13px] leading-[18px] bg-[#16151A]">
                      <span className="flex items-center gap-2 text-[#a39bb5]">
                        Sucre ou miel
                      </span>
                      <span className="font-mono-num font-semibold text-[#a39bb5]">
                        {recipe.ingredients.sugarG} g
                      </span>
                    </div>
                  )}
                  {recipe.ingredients.addons.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between text-[13px] leading-[18px] bg-[#16151A]">
                      <span className="flex items-center gap-2 text-[#a39bb5]">
                        {a.name}
                      </span>
                      <span className="font-mono-num font-semibold text-[#a39bb5]">{a.weightG} g</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick schedule overview */}
              <div className="rounded-xl bg-[#2A2735] border border-[#FBBF24]/25 p-3.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 text-[#a39bb5] pl-[3px]">
                  <Clock className="w-4 h-4 text-[#FBBF24]" />
                  <span className="text-[14px] leading-[20px] font-bold text-[#a39bb5]" style={{ fontSize: '14px', lineHeight: '20px', color: '#a39bb5' }}>Durée totale (ressuyage inclus)</span>
                </div>
                <span className="font-mono-num font-['JetBrains_Mono'] text-[14px] font-normal text-[#a39bb5]">
                  {formatDuration(recipe.totalLeadMinutes)}
                </span>
              </div>

              {/* Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedActionBtn('cook');
                    onStartCooking();
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 px-3 py-3 hover:bg-[#A855F7] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold transition-colors min-h-[48px] ${
                    selectedActionBtn === 'cook'
                      ? 'text-[13px] leading-[18px] text-[#fbbf23] font-bold'
                      : 'text-[14px] leading-[20px] font-semibold text-[#F8FAFC]'
                  }`}
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  Lancer en Mode Cuisine
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2A2735] border border-[#E0AAFF]/30 px-3 py-3 hover:border-[#FBBF24]/50 hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold transition-colors min-h-[48px] ${
                    savedNotice || selectedActionBtn === 'save'
                      ? 'text-[13px] leading-[18px] text-[#fbbf23] font-bold'
                      : 'text-[14px] leading-[20px] font-semibold text-[#a39bb5]'
                  }`}
                >
                  <BookmarkPlus className="w-4 h-4 text-[#E0AAFF] shrink-0" />
                  {savedNotice ? 'Enregistré !' : 'Enregistrer dans le Carnet'}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
