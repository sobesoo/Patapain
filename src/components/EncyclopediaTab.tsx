import React, { useMemo, useState } from 'react';
import { Calculator, Search, Thermometer, Wheat } from 'lucide-react';
import { FLOUR_CATALOG } from '../data/flours';
import { ThemedSelect } from './ThemedSelect';

export const EncyclopediaTab: React.FC = () => {
  const [section, setSection] = useState<'flours' | 'yeast' | 'temp'>('flours');
  const [searchQuery, setSearchQuery] = useState('');

  // Yeast converter state
  const [sourceYeastType, setSourceYeastType] = useState<'fraiche' | 'seche_active' | 'seche_instantanee' | 'levain_liquide' | 'levain_dur'>('fraiche');
  const [hasSelectedYeast, setHasSelectedYeast] = useState(false);
  const [sourceAmountG, setSourceAmountG] = useState<number>(12);

  // Base Temperature calculator state
  const [targetBaseTemp, setTargetBaseTemp] = useState<number>(58);
  const [airTemp, setAirTemp] = useState<number>(22);
  const [flourTemp, setFlourTemp] = useState<number>(20);
  const [frictionTemp, setFrictionTemp] = useState<number>(4);

  const filteredFlours = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return FLOUR_CATALOG;
    return FLOUR_CATALOG.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.flavorProfile.toLowerCase().includes(q) ||
        f.usageTip.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  // Convert everything via fresh yeast equivalence
  const yeastEquivalents = useMemo(() => {
    const factorsToFresh = {
      fraiche: 1,
      seche_active: 2.2,
      seche_instantanee: 3.0,
      levain_liquide: 0.06, // ~100g levain ~ 6g fresh yeast fermentation power (with longer time)
      levain_dur: 0.075,
    };
    const freshG = sourceAmountG * factorsToFresh[sourceYeastType];
    return {
      fraiche: Number(freshG.toFixed(1)),
      seche_active: Number((freshG / 2.2).toFixed(1)),
      seche_instantanee: Number((freshG / 3.0).toFixed(1)),
      levain_liquide: Math.round(freshG / 0.06),
      levain_dur: Math.round(freshG / 0.075),
    };
  }, [sourceAmountG, sourceYeastType]);

  const calculatedWaterTemp = targetBaseTemp - (airTemp + flourTemp + frictionTemp);
  const tempGaugePct = Math.min(100, Math.max(0, (calculatedWaterTemp / 45) * 100));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28">
      <div
        className="relative flex flex-col justify-between border-none px-6 py-5 rounded-2xl overflow-hidden bg-[#16151A] shadow-lg h-[251px] mt-0 mb-[-6px]"
      >
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none"
          style={{
            backgroundImage: 'url("https://1884403144.rsc.cdn77.org/foto/pecivo-celozrnne-pecivo-chleba-housky-houska-chleb-celozrnne/MTIwMHg5MDAvZmlsdGVyczpub191cHNjYWxlKDEpL2ltZw/2357469.jpg?v=0&st=CMYReQvl5TuZ-RFu9H6QAiycBAL0tlH4cSHyO6j9o-4&ts=1600812000&e=0")',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#16151A]/5 via-[#16151A]/55 to-[#16151A] pointer-events-none" />
        {/* Subtle celestial corner stars & fine arc inside banner */}
        <svg
          viewBox="0 0 800 250"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M24 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FBBF24" fillOpacity="0.5" />
          <path d="M776 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#38BDF8" fillOpacity="0.5" />
          <line x1="42" y1="29" x2="180" y2="29" stroke="#FBBF24" strokeOpacity="0.22" strokeWidth="0.75" strokeDasharray="3 5" />
          <line x1="620" y1="29" x2="758" y2="29" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="0.75" strokeDasharray="3 5" />
        </svg>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 w-full">
          <div className="ml-[10px] mt-[-4px]">
            <p className="text-[0px] font-normal leading-[0px] uppercase tracking-widest text-[#FBBF24]">
              Patapain · Labo &amp; Outils
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] ml-[-4px] mt-[4px] pt-0">
              Labo &amp; Outils
            </h1>
            <p className="mt-[3px] ml-[-4px] text-[15px] text-[#e2dcf0] font-bold">
              Farines · ferments · température de base
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <div
          className={`grid grid-cols-3 max-w-full rounded-xl bg-[#211F29] p-1 border border-[#FBBF24]/25 shrink-0 ${
            section === 'flours' ? 'w-[399px]' : 'w-[814px]'
          }`}
        >
          <button
            type="button"
            onClick={() => setSection('flours')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[14px] leading-[20px] font-bold min-h-[40px] transition-colors ${
              section === 'flours'
                ? 'bg-[#9D4EDD] border border-[#FBBF24]/50 text-[#fbbf24]'
                : 'text-[#a39bb5] hover:text-[#fbbf24]'
            }`}
          >
            <Wheat className={`w-3.5 h-3.5 ${section === 'flours' ? 'text-[#FBBF24]' : 'text-[#FBBF24]/75'}`} />
            Farines
          </button>
          <button
            type="button"
            onClick={() => setSection('yeast')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[14px] leading-[20px] font-bold min-h-[40px] transition-colors ${
              section === 'yeast'
                ? 'bg-[#9D4EDD] border border-[#FBBF24]/50 text-[#fbbf24]'
                : 'text-[#a39bb5] hover:text-[#fbbf24]'
            }`}
          >
            <Calculator className={`w-3.5 h-3.5 ${section === 'yeast' ? 'text-[#E0AAFF]' : 'text-[#E0AAFF]/75'}`} />
            Levures
          </button>
          <button
            type="button"
            onClick={() => setSection('temp')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[14px] leading-[20px] font-bold min-h-[40px] transition-colors ${
              section === 'temp'
                ? 'bg-[#9D4EDD] border border-[#FBBF24]/50 text-[#fbbf24]'
                : 'text-[#a39bb5] hover:text-[#fbbf24]'
            }`}
          >
            <Thermometer className={`w-3.5 h-3.5 ${section === 'temp' ? 'text-[#38BDF8]' : 'text-[#38BDF8]/75'}`} />
            T° de base
          </button>
        </div>

        {section === 'flours' && (
          <div className="relative max-w-full">
            <Search className="w-4 h-4 text-[#FBBF24] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher une farine (T65, seigle, épeautre...)"
              className="w-[399px] max-w-full h-[50px] ml-0 mt-[-3px] rounded-xl bg-[#211F29] border border-[#FBBF24]/25 pl-[40px] pr-4 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#a39bb5] focus:outline-none focus:border-[#FBBF24]/60 min-h-[44px]"
            />
          </div>
        )}
      </div>

      {section === 'flours' && (
        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFlours.map((flour, idx) => {
              const flavorStyleClass =
                idx === 4
                  ? 'text-[12.5px] leading-[18px]'
                  : idx === 7
                  ? 'text-[11px] leading-[20px]'
                  : idx === 10
                  ? 'text-[13px] leading-[18px] h-[36px]'
                  : 'text-[13px] leading-[18px]';

              const usageTipLeadingClass =
                idx === 6 || idx === 7 ? 'leading-[20px]' : 'leading-[18px]';

              return (
                <article
                  key={flour.id}
                  className={`rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-3.5${
                    idx < 2 ? ' mt-[6px]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 border-b border-[#FBBF24]/15 pb-3">
                    <div>
                      <h2
                        className={`font-['Plus_Jakarta_Sans'] text-[15px] font-bold text-[#a39bb5]${
                          idx !== 1 ? ' leading-[20px]' : ''
                        }`}
                      >
                        {flour.name}
                      </h2>
                      <p className="font-mono-num text-[13px] leading-[18px] text-[#a39bb5] mt-0.5">
                        Cendres {flour.ashContent} · {flour.strengthW}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs rounded-xl bg-[#16151A] border border-dashed border-[#38BDF8]/35 px-3.5 py-2.5">
                    <span className="text-[13px] leading-[20px] font-bold text-[#a39bb5]">
                      Hydratation idéale
                    </span>
                    <span className="font-mono-num font-bold text-[13px] leading-[18px] text-[#a39bb5]">
                      {flour.idealHydration}% ({flour.hydrationRange[0]}–{flour.hydrationRange[1]}%)
                    </span>
                  </div>

                  <p className={`${flavorStyleClass} text-[#a39bb5]`}>{flour.flavorProfile}</p>
                  <p
                    className={`text-[13px] ${usageTipLeadingClass} text-[#a39bb5] border-t border-dashed border-[#343041] pt-2.5`}
                  >
                    {flour.usageTip}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {section === 'yeast' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-5">
            <div className="flex items-center gap-3 border-b border-[#FBBF24]/20 pb-3.5">
              <span className="h-9 w-9 rounded-full bg-[#16151A] border border-[#E0AAFF]/45 text-[#E0AAFF] flex items-center justify-center shrink-0">
                <Calculator className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-[13px] leading-[20px] font-['Plus_Jakarta_Sans'] font-bold tracking-wider text-[#a39bb5]">
                  Convertisseur de ferments
                </h2>
                <p className="text-[13px] leading-[20px] text-[#a39bb5] mt-0.5">
                  Saisissez le poids de votre recette d’origine pour obtenir instantanément les équivalences
                </p>
              </div>
            </div>

            <div>
              <ThemedSelect
                value={hasSelectedYeast ? sourceYeastType : ''}
                placeholder="Ferment de départ"
                onChange={(val) => {
                  if (!val) {
                    setHasSelectedYeast(false);
                    setSourceYeastType('fraiche');
                    return;
                  }
                  setHasSelectedYeast(true);
                  setSourceYeastType(val as typeof sourceYeastType);
                }}
                ariaLabel="Ferment de départ"
                className="w-full"
                triggerClassName="ml-[2px] bg-[#16151A] rounded-xl pl-[14px] pr-3.5 py-2.5 text-[13px] min-h-[44px]"
                labelClassName="leading-[20px] ml-[3px]"
                chevronClassName="text-[#a39bb5] mt-0 mb-0 mr-[4px]"
                options={[
                  { value: '', label: 'Ferment de départ' },
                  { value: 'fraiche', label: 'Levure boulangère fraîche' },
                  { value: 'seche_active', label: 'Levure sèche active (à réhydrater)' },
                  { value: 'seche_instantanee', label: 'Levure sèche instantanée' },
                  { value: 'levain_liquide', label: 'Levain naturel liquide (100%)' },
                  { value: 'levain_dur', label: 'Levain naturel dur (50%)' },
                ]}
              />
            </div>

            <div className="rounded-xl bg-[#16151A] border border-dashed border-[#343041] p-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-[13px] leading-[20px] h-[24px] ml-[3px] font-bold text-[#a39bb5]">Quantité dans la recette</span>
                <span className="font-mono-num text-[13px] font-bold text-[#a39bb5] pl-0 pr-0 pt-0 ml-0 mr-[3px]">
                  {sourceAmountG} g
                </span>
              </div>
              <input
                type="number"
                min={0.5}
                max={400}
                step={0.5}
                value={sourceAmountG}
                onChange={(e) => setSourceAmountG(Math.max(0.5, Number(e.target.value) || 0))}
                className="w-full rounded-xl bg-[#211F29] border border-[#343041] pl-[18px] pr-3.5 py-2.5 text-[13px] font-mono-num text-[#a39bb5] focus:outline-none focus:border-[#FBBF24]/60 min-h-[44px]"
              />
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-3.5 h-[291.797px] mb-0">
            <div className="flex items-center justify-between border-none h-[26px] ml-0 mt-[-7px] mb-[2px]">
              <h3 className="text-[13px] leading-[20px] font-['Plus_Jakarta_Sans'] font-bold tracking-wider text-[#a39bb5] ml-[16px] pl-0 pt-0">
                Equivalences calculées
              </h3>
            </div>
            <div className="divide-y divide-[#343041] rounded-xl bg-[#16151A]/80 border border-dashed border-[#FBBF24]/30 px-4 pt-0 pb-0 pr-[16px] h-[220.812px] ml-0 mr-0 mt-[12px] mb-[6px]">
              <div className="py-3 flex justify-between text-sm">
                <span className="flex items-center gap-2 text-[13px] text-[#a39bb5]">
                  Levure fraîche (cube)
                </span>
                <span className="font-mono-num text-[13px] font-bold text-[#a39bb5]">{yeastEquivalents.fraiche} g</span>
              </div>
              <div className="py-3 flex justify-between text-sm">
                <span className="flex items-center gap-2 text-[13px] text-[#a39bb5]">
                  Levure sèche active
                </span>
                <span className="font-mono-num text-[13px] font-bold text-[#a39bb5]">{yeastEquivalents.seche_active} g</span>
              </div>
              <div className="py-3 flex justify-between text-sm">
                <span className="flex items-center gap-2 text-[13px] text-[#a39bb5]">
                  Levure sèche instantanée
                </span>
                <span className="font-mono-num text-[13px] font-bold text-[#a39bb5]">{yeastEquivalents.seche_instantanee} g</span>
              </div>
              <div className="py-3 flex justify-between text-sm">
                <span className="flex items-center gap-2 text-[13px] text-[#a39bb5]">
                  Levain liquide 100% (pousse plus longue)
                </span>
                <span className="font-mono-num text-[13px] font-bold text-[#a39bb5]">{yeastEquivalents.levain_liquide} g</span>
              </div>
              <div className="py-3 flex justify-between text-sm">
                <span className="flex items-center gap-2 text-[13px] text-[#a39bb5]">
                  Levain dur 50%
                </span>
                <span className="font-mono-num text-[13px] font-bold text-[#a39bb5]">{yeastEquivalents.levain_dur} g</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {section === 'temp' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-4">
            <div className="flex items-center gap-3 border-b border-[#FBBF24]/20 pb-3.5">
              <span className="h-9 w-9 rounded-full bg-[#16151A] border border-[#38BDF8]/45 text-[#38BDF8] flex items-center justify-center shrink-0">
                <Thermometer className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-[13px] leading-[20px] font-bold text-[#a39bb5] font-['Plus_Jakarta_Sans'] tracking-wider">
                  Calculateur de température de Base
                </h2>
                <p className="text-[13px] leading-[20px] text-[#a39bb5] mt-0.5">
                  Formule professionnelle : T° Eau = T° Base − (T° Pièce + T° Farine + Échauffement)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#2A2735] border border-[#FBBF24]/25 p-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[13px] leading-[20px] text-[#a39bb5]">T° de Base cible</span>
                  <span className="font-mono-num font-bold text-[13px] leading-[20px] text-[#a39bb5]">{targetBaseTemp} °C</span>
                </div>
                <input
                  type="range"
                  min={52}
                  max={68}
                  value={targetBaseTemp}
                  onChange={(e) => setTargetBaseTemp(Number(e.target.value))}
                  className="chrome-slider w-full"
                />
              </div>

              <div className="rounded-xl bg-[#2A2735] border border-[#38BDF8]/25 p-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[13px] leading-[20px] text-[#a39bb5]">T° ambiante pièce</span>
                  <span className="font-mono-num font-bold text-[13px] leading-[20px] text-[#a39bb5]">{airTemp} °C</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={34}
                  value={airTemp}
                  onChange={(e) => setAirTemp(Number(e.target.value))}
                  className="chrome-slider cyan-slider w-full"
                />
              </div>

              <div className="rounded-xl bg-[#2A2735] border border-[#E0AAFF]/25 p-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[13px] leading-[20px] text-[#a39bb5]">T° de la farine</span>
                  <span className="font-mono-num font-bold text-[13px] leading-[20px] text-[#a39bb5]">{flourTemp} °C</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={30}
                  value={flourTemp}
                  onChange={(e) => setFlourTemp(Number(e.target.value))}
                  className="chrome-slider w-full"
                />
              </div>

              <div className="rounded-xl bg-[#2A2735] border border-[#343041] p-4 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[13px] leading-[20px] font-normal text-[#a39bb5]">Échauffement pétrissage</span>
                  <span className="font-mono-num font-bold text-[13px] leading-[20px] text-[#a39bb5]">+{frictionTemp} °C</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  value={frictionTemp}
                  onChange={(e) => setFrictionTemp(Number(e.target.value))}
                  className="chrome-slider w-full"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#211F29] border border-[#FBBF24]/30 p-6 flex flex-col justify-center items-center text-center space-y-4">
            {/* Astrolabe Water Temperature Dial */}
            <div className="relative h-40 w-40 flex items-center justify-center">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="70" cy="70" r="64" fill="#16151A" stroke="#FBBF24" strokeOpacity="0.35" strokeWidth="1" />
                <circle cx="70" cy="70" r="54" fill="none" stroke="#38BDF8" strokeOpacity="0.22" strokeWidth="0.75" strokeDasharray="3 5" />
                <circle cx="70" cy="70" r="38" fill="none" stroke="#FBBF24" strokeOpacity="0.2" strokeWidth="0.75" strokeDasharray="2 4" />
                <line x1="70" y1="10" x2="70" y2="130" stroke="#FBBF24" strokeOpacity="0.16" strokeWidth="0.75" strokeDasharray="2 4" />
                <line x1="10" y1="70" x2="130" y2="70" stroke="#FBBF24" strokeOpacity="0.16" strokeWidth="0.75" strokeDasharray="2 4" />
                <circle
                  cx="70"
                  cy="70"
                  r="58"
                  fill="none"
                  stroke={calculatedWaterTemp >= 36 ? '#FBBF24' : '#38BDF8'}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 58}
                  strokeDashoffset={2 * Math.PI * 58 * (1 - tempGaugePct / 100)}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <Thermometer
                  className={`w-4 h-4 mb-1 ${calculatedWaterTemp >= 36 ? 'text-[#FBBF24]' : 'text-[#38BDF8]'}`}
                />
                <span className="font-mono-num text-3xl font-bold text-[#a39bb5]">
                  {calculatedWaterTemp}°C
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[14px] leading-[20px] tracking-widest font-['Plus_Jakarta_Sans'] font-bold text-[#a39bb5]">
                Température d’eau recommandée
              </div>
              <p className="text-[13px] leading-[21.125px] text-[#a39bb5] max-w-xs">
                {calculatedWaterTemp <= 8
                  ? 'Eau glacée nécessaire (utilisez eau du frigo + glaçons pesés)'
                  : calculatedWaterTemp >= 36
                  ? 'Eau tiède à chaude (ne dépassez pas 40°C pour ne pas fragiliser les levures)'
                  : 'Eau tempérée idéale pour viser une pâte autour de 24°C en fin de pétrissage'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
