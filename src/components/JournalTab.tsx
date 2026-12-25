import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  Droplets,
  ExternalLink,
  FileImage,
  FileText,
  Flame,
  Layers,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Wheat,
  X,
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
  BakeLogEntry,
  BreadBaseType,
  BreadConfig,
  BreadShapeId,
  CalculatedRecipe,
  FermentationEnv,
  FermentationMode,
  FermentType,
  FlourId,
  KneadingMethod,
  RecipeFormatTemplate,
} from '../types/bread';
import { calculateRecipe } from '../utils/breadEngine';
import {
  buildEntryFromConfig,
  getBakingModeDescription,
  getFermentationSummary,
  getFlourSummary,
  RECIPE_FORMAT_TEMPLATES,
} from '../utils/configuratorFormatter';
import {
  copyRecipeText,
  createPrintableHtmlBlobUrl,
  exportPrintableHtml,
  exportRecipeImage,
  exportRecipePdf,
  getMailtoShareUrl,
  getWhatsAppShareUrl,
  resolveRecipeDetails,
  shareRecipeNative,
  type ImageExportFormat,
} from '../utils/recipeExport';
import { ThemedSelect } from './ThemedSelect';

interface JournalTabProps {
  entries: BakeLogEntry[];
  currentConfig: BreadConfig;
  currentRecipe: CalculatedRecipe;
  onAddEntry: (entry: BakeLogEntry) => void;
  onUpdateEntry: (entry: BakeLogEntry) => void;
  onDeleteEntry: (id: string) => void;
  onLoadConfig: (config: BreadConfig) => void;
}

const FERMENT_OPTIONS: Array<{ id: FermentType; label: string }> = [
  { id: 'levain_liquide', label: 'Levain liquide (100%)' },
  { id: 'levain_dur', label: 'Levain dur (50%)' },
  { id: 'levain_deshydrate', label: 'Levain déshydraté' },
  { id: 'poolish', label: 'Poolish (liquide)' },
  { id: 'biga', label: 'Biga (ferme)' },
  { id: 'pate_fermentee', label: 'Pâte fermentée' },
  { id: 'levure_fraiche', label: 'Levure fraîche' },
  { id: 'levure_seche_active', label: 'Levure sèche active' },
  { id: 'levure_seche_instantanee', label: 'Levure instantanée' },
];

const BAKING_MODE_OPTIONS: Array<{ id: BakingMode; label: string }> = [
  { id: 'cocotte_prechauffee', label: 'Cocotte préchauffée' },
  { id: 'cocotte_froide', label: 'Cocotte départ à froid' },
  { id: 'four_statique', label: 'Four statique' },
  { id: 'four_chaleur_tournante', label: 'Chaleur tournante' },
  { id: 'air_fryer', label: 'Air Fryer' },
];

const TEMPLATE_ACCENTS: Record<
  RecipeFormatTemplate,
  { color: string; shape: 'diamond' | 'scale' | 'moon' | 'star' }
> = {
  editorial: { color: '#9D4EDD', shape: 'diamond' },
  baker_sheet: { color: '#FBBF24', shape: 'scale' },
  timeline: { color: '#38BDF8', shape: 'moon' },
  compact_card: { color: '#E0AAFF', shape: 'star' },
};

export const JournalTab: React.FC<JournalTabProps> = ({
  entries,
  currentConfig,
  currentRecipe,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onLoadConfig,
}) => {
  // Feedback banner for main page actions
  const [feedback, setFeedback] = useState<{ message: string; type: 'info' | 'error' } | null>(null);

  // Composer modal state
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState(currentRecipe.title);
  const [rating, setRating] = useState(5);
  const [crumbNotes, setCrumbNotes] = useState('');
  const [crustNotes, setCrustNotes] = useState('');
  const [adjustments, setAdjustments] = useState('');
  const [composerTemplate, setComposerTemplate] = useState<RecipeFormatTemplate>('editorial');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);

  // Configurator Combinations Studio state
  const [studioTemplate, setStudioTemplate] = useState<RecipeFormatTemplate>('editorial');
  const [studioConfig, setStudioConfig] = useState<BreadConfig>(() => ({
    ...currentConfig,
    flours: currentConfig.flours.map((f) => ({ ...f })),
    addons: [...currentConfig.addons],
  }));
  const [selectedStudioFields, setSelectedStudioFields] = useState<Record<string, boolean>>({});
  const [selectedHeroBtn, setSelectedHeroBtn] = useState<'new' | 'studio' | null>(null);
  const [justAddedToCarnet, setJustAddedToCarnet] = useState(false);
  const [justSynced, setJustSynced] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const studioRecipe = useMemo(() => calculateRecipe(studioConfig), [studioConfig]);
  const studioPreviewEntry = useMemo(
    () =>
      buildEntryFromConfig(studioConfig, studioRecipe, {
        template: studioTemplate,
        idPrefix: 'studio_preview',
      }),
    [studioConfig, studioRecipe, studioTemplate]
  );
  const studioPreviewDetails = useMemo(
    () => resolveRecipeDetails(studioPreviewEntry, studioTemplate),
    [studioPreviewEntry, studioTemplate]
  );

  // Per-card detail, export, share, and print state
  const [detailEntry, setDetailEntry] = useState<BakeLogEntry | null>(null);
  const [openMenu, setOpenMenu] = useState<{ entryId: string; kind: 'export' | 'share' } | null>(
    null
  );
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printEntry, setPrintEntry] = useState<BakeLogEntry | null>(null);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [printHtmlUrl, setPrintHtmlUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const syncTimerRef = useRef<number | null>(null);

  const activePrintEntry = printEntry ?? detailEntry ?? entries[0] ?? null;
  const activePrintDetails = useMemo(
    () => (activePrintEntry ? resolveRecipeDetails(activePrintEntry) : null),
    [activePrintEntry]
  );

  useEffect(() => {
    if (!printPreviewOpen || !activePrintEntry || !activePrintDetails) {
      setPrintHtmlUrl(null);
      return;
    }
    const url = createPrintableHtmlBlobUrl(activePrintEntry, activePrintDetails.template);
    setPrintHtmlUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [printPreviewOpen, activePrintEntry, activePrintDetails]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const closeOnOutsideClick = () => setOpenMenu(null);
    window.addEventListener('click', closeOnOutsideClick);
    return () => window.removeEventListener('click', closeOnOutsideClick);
  }, [openMenu]);

  const showToast = (message: string, type: 'info' | 'error' = 'info') => {
    setFeedback({ message, type });
  };

  const openComposer = () => {
    const richDraft = buildEntryFromConfig(currentConfig, currentRecipe);
    setTitle(richDraft.title);
    setRating(5);
    setCrumbNotes(richDraft.crumbNotes);
    setCrustNotes(richDraft.crustNotes);
    setAdjustments(richDraft.adjustments);
    setComposerTemplate('editorial');
    setPhotoDataUrl(undefined);
    setComposerOpen(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.78));
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entry = buildEntryFromConfig(currentConfig, currentRecipe, {
      idPrefix: 'bake',
      title: title.trim() || currentRecipe.title,
      rating,
      crumbNotes: crumbNotes.trim(),
      crustNotes: crustNotes.trim(),
      adjustments: adjustments.trim(),
      template: composerTemplate,
      photoDataUrl: photoDataUrl ?? currentRecipe.coverImage,
    });
    onAddEntry(entry);
    setComposerOpen(false);
    showToast('Fournée mise en forme et enregistrée dans le carnet de bord.');
  };

  const markStudioField = (field: string) => {
    setSelectedStudioFields((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const updateStudioConfig = (next: BreadConfig) => {
    setSyncMessage(null);
    setJustAddedToCarnet(false);
    setStudioConfig(next);
  };

  const handleSyncActiveConfig = () => {
    const cloned: BreadConfig = {
      ...currentConfig,
      flours: currentConfig.flours.map((f) => ({ ...f })),
      addons: [...currentConfig.addons],
    };
    const wasDifferent = JSON.stringify(studioConfig) !== JSON.stringify(cloned);
    setJustAddedToCarnet(false);
    setStudioConfig(cloned);
    setSelectedStudioFields({
      baseType: true,
      shape: true,
      flour: true,
      fermentType: true,
      kneadingMethod: true,
      fermentation: true,
      bakingMode: true,
    });

    const summary = `« ${currentRecipe.title} » (${currentRecipe.effectiveHydrationPct}% · ${currentRecipe.ingredients.totalDoughWeightG} g)`;
    const msg = wasDifferent
      ? `Recette active synchronisée : ${summary}.`
      : `L’atelier affiche déjà la recette active du Configurateur : ${summary}.`;

    setSyncMessage(msg);
    setJustSynced(true);
    showToast(msg);

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      setJustSynced(false);
      syncTimerRef.current = null;
    }, 2400);
  };

  const toggleStudioAddon = (addonId: AddonId) => {
    const exists = studioConfig.addons.includes(addonId);
    const nextAddons = exists
      ? studioConfig.addons.filter((id) => id !== addonId)
      : [...studioConfig.addons, addonId];
    updateStudioConfig({
      ...studioConfig,
      addons: nextAddons,
      isComposed: nextAddons.length > 0,
      manualHydrationOverride: false,
    });
  };

  const handleAddCombinationToCarnet = (
    cfg: BreadConfig,
    customTitle?: string,
    template: RecipeFormatTemplate = studioTemplate
  ) => {
    const created = buildEntryFromConfig(cfg, undefined, {
      title: customTitle,
      template,
      idPrefix: 'combo',
    });
    onAddEntry(created);
    setDetailEntry(created);
    setJustAddedToCarnet(true);
    showToast(
      `Combinaison « ${created.title} » mise en forme (${
        RECIPE_FORMAT_TEMPLATES.find((t) => t.id === template)?.label ?? template
      }) et ajoutée au Carnet.`
    );
  };

  const handleChangeEntryTemplate = (entry: BakeLogEntry, template: RecipeFormatTemplate) => {
    const updated: BakeLogEntry = { ...entry, formatTemplate: template };
    if (entry.id.startsWith('preview_')) {
      setDetailEntry(updated);
      if (printEntry?.id === entry.id) {
        setPrintEntry(updated);
      }
      return;
    }
    onUpdateEntry(updated);
    if (detailEntry?.id === entry.id) {
      setDetailEntry(updated);
    }
    if (printEntry?.id === entry.id) {
      setPrintEntry(updated);
    }
  };

  const handleExportFormat = async (
    entry: BakeLogEntry,
    format: ImageExportFormat | 'pdf',
    templateOverride?: RecipeFormatTemplate
  ) => {
    setOpenMenu(null);
    setExportingId(entry.id);
    try {
      if (format === 'pdf') {
        exportRecipePdf(entry, templateOverride);
        showToast(`Fiche PDF de « ${entry.title} » téléchargée.`);
      } else {
        await exportRecipeImage(entry, format, templateOverride);
        showToast(`Image ${format.toUpperCase()} de « ${entry.title} » téléchargée.`);
      }
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Erreur lors de l’export de la recette.';
      showToast(msg, 'error');
    } finally {
      setExportingId(null);
    }
  };

  const handleCopyRecipe = async (
    entry: BakeLogEntry,
    templateOverride?: RecipeFormatTemplate
  ) => {
    setOpenMenu(null);
    const ok = await copyRecipeText(entry, templateOverride);
    if (ok) {
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 2200);
      showToast('Recette complète copiée dans le presse-papiers.');
    } else {
      showToast('Copie impossible sur ce navigateur.', 'error');
    }
  };

  const handleNativeShare = async (
    entry: BakeLogEntry,
    includeImageFile = false,
    templateOverride?: RecipeFormatTemplate
  ) => {
    setOpenMenu(null);
    const status = await shareRecipeNative(entry, includeImageFile, templateOverride);
    if (status === 'shared') {
      showToast('Recette partagée.');
    } else if (status === 'unsupported') {
      await handleCopyRecipe(entry, templateOverride);
      showToast('Partage natif indisponible ici : recette copiée dans le presse-papiers.');
    } else if (status === 'error') {
      showToast('Le partage a échoué. Essayez la copie ou l’export.', 'error');
    }
  };

  const closePrintPreview = () => {
    setPrintNotice(null);
    setPrintPreviewOpen(false);
  };

  const handlePrintEntry = (entry: BakeLogEntry) => {
    setPrintNotice(null);
    flushSync(() => {
      setOpenMenu(null);
      setPrintEntry(entry);
      setPrintPreviewOpen(true);
    });
    try {
      window.print();
    } catch {
      // Sandboxed preview iframe blocked native print dialog; print preview overlay stays open
    }
  };

  const detailResolved = useMemo(
    () => (detailEntry ? resolveRecipeDetails(detailEntry) : null),
    [detailEntry]
  );

  return (
    <>
      <div className="no-print mx-auto w-full max-w-6xl px-4 pt-5 pb-28 bg-[#16151A]">
        {/* Hero Header */}
        <div className="relative flex flex-col justify-between border-none px-6 pt-5 pb-5 rounded-2xl overflow-hidden bg-[#16151A] shadow-lg h-[251px] mt-0 mb-[-6px]">
          <div
            className="absolute inset-0 bg-cover bg-no-repeat pointer-events-none"
            style={{
              backgroundImage:
                'url("https://www.healthyfood.com/wp-content/uploads/2017/03/The_truth_about_gluten.jpg")',
              backgroundPosition: '100% center',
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
            <path d="M776 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#E0AAFF" fillOpacity="0.5" />
            <line x1="42" y1="29" x2="180" y2="29" stroke="#FBBF24" strokeOpacity="0.22" strokeWidth="0.75" strokeDasharray="3 5" />
            <line x1="620" y1="29" x2="758" y2="29" stroke="#FBBF24" strokeOpacity="0.22" strokeWidth="0.75" strokeDasharray="3 5" />
          </svg>

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div className="ml-[6px] mt-[-4px]">
              <h1 className="font-['Cinzel'] text-[30px] leading-[36px] font-bold text-[#F8FAFC] mt-[4px]">
                Carnet de Bord
              </h1>
              <p className="text-[15px] leading-[20px] text-[#e2dcf0] font-bold mt-[4px] max-w-xl">
                Mettez en forme vos combinaisons du Configurateur
              </p>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 pt-3">
            <button
              type="button"
              onClick={() => {
                setSelectedHeroBtn('new');
                openComposer();
              }}
              className={`inline-flex items-center gap-2 rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 px-4 py-2.5 hover:bg-[#A855F7] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold min-h-[40px] ${
                composerOpen || selectedHeroBtn === 'new'
                  ? 'text-[13px] leading-[18px] text-[#fbbf23] font-bold'
                  : 'text-xs font-semibold text-[#F8FAFC]'
              }`}
            >
              <Plus className="w-4 h-4 text-[#FBBF24] ml-[-4px]" />
              Nouvelle fournée
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedHeroBtn('studio');
                workspaceRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl bg-[#211F29]/90 border border-[#FBBF24]/30 px-3.5 py-2.5 hover:border-[#FBBF24]/60 hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf23] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf23] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf23] active:font-bold min-h-[40px] ${
                selectedHeroBtn === 'studio'
                  ? 'text-[13px] leading-[18px] text-[#fbbf23] font-bold'
                  : 'text-xs font-medium text-[#e2dcf0]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-[#E0AAFF]" />
              Studio Configurateur
            </button>
          </div>
        </div>

        {/* Inline Feedback Toast */}
        {feedback && (
          <div
            role="status"
            className={`mt-5 rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
              feedback.type === 'error'
                ? 'bg-[#FBBF24]/12 border-[#FBBF24]/45 text-[#F8FAFC]'
                : 'bg-[#9D4EDD]/12 border-[#FBBF24]/35 text-[#FBBF24]'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 rounded-md hover:bg-[#343041]/60"
              aria-label="Fermer la notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Configurator Combinations Studio & Formatting */}
        <section
          ref={workspaceRef}
          aria-label="Atelier de mise en forme et combinaisons"
          className="mt-6 rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FBBF24]/20 pb-4">
            <div className="flex items-center gap-3">
              <span className="h-9 w-9 rounded-full bg-[#16151A] border border-[#FBBF24]/45 text-[#FBBF24] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#a39bb5] font-['Plus_Jakarta_Sans'] ml-[-3px]">
                  Atelier de mise en forme &amp; combinaisons du Configurateur
                </h2>
                <p className="text-[13px] leading-[20px] text-[#a39bb5] mt-0.5 ml-[-2px]">
                  Assemblez, mettez en forme (quatre gabarits), exportez, partagez ou imprimez toutes les combinaisons
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {/* Step 1: 4 Format Templates */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 h-[67px] ml-0 mt-[-7px]">
                <h2 className="text-sm font-bold text-[#a39bb5] font-['Plus_Jakarta_Sans'] flex items-center gap-2 ml-[10px]">
                  <Layers className="w-4 h-4 text-[#E0AAFF]" />
                  Choisir un gabarit de mise en forme (exports png, jpg, webp, pdf &amp; impression)
                </h2>
                <button
                  type="button"
                  onClick={handleSyncActiveConfig}
                  className={`inline-flex items-center gap-1.5 rounded-lg border-none bg-[#211f29] mt-[-28px] h-[25px] underline px-3 py-1.5 text-[13px] leading-[20px] font-medium transition-colors ${
                    justSynced
                      ? 'text-[#FBBF24]'
                      : 'text-[#E0AAFF]'
                  }`}
                >
                  {justSynced ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" />
                  )}
                  {justSynced
                    ? 'Recette synchronisée'
                    : 'Synchroniser la recette active du Configurateur'}
                </button>
              </div>

              {syncMessage && (
                <div
                  role="status"
                  className="rounded-xl border border-[#FBBF24]/35 bg-[#9D4EDD]/10 px-3.5 py-2 text-xs text-[#FBBF24]"
                >
                  {syncMessage}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {RECIPE_FORMAT_TEMPLATES.map((tpl) => {
                  const active = studioTemplate === tpl.id;
                  const meta = TEMPLATE_ACCENTS[tpl.id];
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setStudioTemplate(tpl.id)}
                      className={`text-left rounded-xl p-3 border transition-colors text-[13px] text-[#a39bb5] ${
                        active
                          ? 'bg-[#2A2735] border-[#FBBF24]/55 shadow-[0_0_14px_rgba(157,78,221,0.16)]'
                          : 'bg-[#16151A] border-[#343041] hover:border-[#9D4EDD]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] leading-[20px] font-normal text-[#a39bb5] font-['Plus_Jakarta_Sans'] truncate">
                          {tpl.label}
                        </span>
                        {active && (
                          <span className="text-[10px] font-bold text-[#FBBF24] uppercase shrink-0">
                            Actif
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[13px] leading-[20px] text-[#a39bb5]">
                        {tpl.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Interactive Combination Builder + Live Formatted Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Combination Controls */}
              <div className="lg:col-span-6 rounded-xl bg-[#16151A] border border-dashed border-[#343041] p-4 space-y-4">
                <div className="flex items-center justify-between border-none mt-[3px] pb-2.5">
                  <h3 className="text-sm font-bold text-[#a39bb5] flex items-center gap-2 ml-[12px] mt-[5px]">
                    Composer une combinaison
                  </h3>
                  <span className="text-[13px] leading-[20px] font-mono-num text-[#a39bb5] font-semibold">
                    {studioRecipe.effectiveHydrationPct}% · {studioRecipe.ingredients.totalDoughWeightG} g
                  </span>
                </div>

                {/* Base & Forme */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ThemedSelect
                    ariaLabel="Type de pain"
                    placeholder="Type de pain"
                    value={selectedStudioFields.baseType ? studioConfig.baseType : ''}
                    onChange={(val) => {
                      if (!val) return;
                      const base = val as BreadBaseType;
                      const preset = BASE_TYPE_PRESETS[base];
                      markStudioField('baseType');
                      updateStudioConfig({
                        ...studioConfig,
                        baseType: base,
                        flours: preset.defaultFlours.map((f) => ({ ...f })),
                        shape: preset.defaultShape,
                        quantity: preset.defaultQty,
                        unitWeightG: preset.defaultWeightG,
                        saltPct: preset.defaultSaltPct,
                        manualHydrationOverride: false,
                      });
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-3 py-2 text-[13px] min-h-[40px]"
                    labelClassName="leading-[20px]"
                    options={(Object.keys(BASE_TYPE_PRESETS) as BreadBaseType[]).map((key) => ({
                      value: key,
                      label: BASE_TYPE_PRESETS[key].label,
                      checked: !selectedStudioFields.baseType && studioConfig.baseType === key,
                    }))}
                  />

                  <ThemedSelect
                    ariaLabel="Forme & façonnage"
                    placeholder="Forme & façonnage"
                    value={selectedStudioFields.shape ? studioConfig.shape : ''}
                    onChange={(val) => {
                      if (!val) return;
                      const shape = val as BreadShapeId;
                      const spec = BREAD_SHAPES.find((s) => s.id === shape);
                      markStudioField('shape');
                      updateStudioConfig({
                        ...studioConfig,
                        shape,
                        quantity: spec?.defaultQty ?? 1,
                        unitWeightG: spec?.defaultWeightG ?? 750,
                      });
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-3 py-2 text-[13px] min-h-[40px]"
                    labelClassName="leading-[20px]"
                    options={BREAD_SHAPES.map((s) => ({
                      value: s.id,
                      label: `${s.name} (${s.defaultQty}×${s.defaultWeightG} g)`,
                      checked: !selectedStudioFields.shape && studioConfig.shape === s.id,
                    }))}
                  />
                </div>

                {/* Farine principale & Ferment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ThemedSelect
                    ariaLabel={`Farine dominante (${getFlourSummary(studioConfig)})`}
                    placeholder={`Farine dominante (${getFlourSummary(studioConfig)})`}
                    value={
                      selectedStudioFields.flour
                        ? (studioConfig.flours[0]?.flourId ?? 'T65')
                        : ''
                    }
                    onChange={(val) => {
                      if (!val) return;
                      const flourId = val as FlourId;
                      markStudioField('flour');
                      updateStudioConfig({
                        ...studioConfig,
                        flours: [{ flourId, percentage: 100 }],
                        manualHydrationOverride: false,
                      });
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-3 py-2 text-[13px] min-h-[40px]"
                    labelClassName="ml-0 leading-[20px]"
                    options={FLOUR_CATALOG.map((f) => ({
                      value: f.id,
                      label: `${f.name} (hydr. ${f.idealHydration}%)`,
                      dotColor: f.colorHex,
                      checked:
                        !selectedStudioFields.flour &&
                        (studioConfig.flours[0]?.flourId ?? 'T65') === f.id,
                    }))}
                  />

                  <ThemedSelect
                    ariaLabel="Agent de fermentation"
                    placeholder="Agent de fermentation"
                    value={selectedStudioFields.fermentType ? studioConfig.fermentType : ''}
                    onChange={(val) => {
                      if (!val) return;
                      markStudioField('fermentType');
                      updateStudioConfig({
                        ...studioConfig,
                        fermentType: val as FermentType,
                      });
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-3 py-2 text-[14px] min-h-[40px]"
                    labelClassName="leading-[20px] text-[13px]"
                    options={FERMENT_OPTIONS.map((f) => ({
                      value: f.id,
                      label: f.label,
                      checked:
                        !selectedStudioFields.fermentType && studioConfig.fermentType === f.id,
                    }))}
                  />
                </div>

                {/* Pétrissage, Rythme, Environnement, Cuisson */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <ThemedSelect
                    ariaLabel="Pétrissage"
                    placeholder="Pétrissage"
                    value={selectedStudioFields.kneadingMethod ? studioConfig.kneadingMethod : ''}
                    onChange={(val) => {
                      if (!val) return;
                      markStudioField('kneadingMethod');
                      updateStudioConfig({
                        ...studioConfig,
                        kneadingMethod: val as KneadingMethod,
                      });
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-2.5 py-2 text-[13px] leading-[20px] min-h-[40px]"
                    options={[
                      {
                        value: 'manuel',
                        label: 'Manuel (+4°C)',
                        checked:
                          !selectedStudioFields.kneadingMethod &&
                          studioConfig.kneadingMethod === 'manuel',
                      },
                      {
                        value: 'robot',
                        label: 'Robot (+9°C)',
                        checked:
                          !selectedStudioFields.kneadingMethod &&
                          studioConfig.kneadingMethod === 'robot',
                      },
                      {
                        value: 'sans_petrissage',
                        label: 'Sans pétrissage',
                        checked:
                          !selectedStudioFields.kneadingMethod &&
                          studioConfig.kneadingMethod === 'sans_petrissage',
                      },
                    ]}
                  />

                  <ThemedSelect
                    ariaLabel="Levées & Froid"
                    placeholder="Levées & Froid"
                    value={
                      selectedStudioFields.fermentation
                        ? `${studioConfig.fermentationMode}|${studioConfig.fermentationEnv}`
                        : ''
                    }
                    onChange={(val) => {
                      if (!val) return;
                      const [mode, env] = val.split('|') as [
                        FermentationMode,
                        FermentationEnv,
                      ];
                      markStudioField('fermentation');
                      updateStudioConfig({
                        ...studioConfig,
                        fermentationMode: mode,
                        fermentationEnv: env,
                      });
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-2.5 py-2 text-[13px] min-h-[40px]"
                    labelClassName="leading-[20px]"
                    options={(
                      [
                        ['2_levees|froid', '2 levées · Froid 4°C'],
                        ['2_levees|ambiante', '2 levées · Ambiante'],
                        ['2_levees|etuve', '2 levées · Étuve 27°C'],
                        ['1_levee|ambiante', '1 levée · Ambiante'],
                        ['1_levee|etuve', '1 levée · Étuve 27°C'],
                      ] as const
                    ).map(([val, label]) => ({
                      value: val,
                      label,
                      checked:
                        !selectedStudioFields.fermentation &&
                        `${studioConfig.fermentationMode}|${studioConfig.fermentationEnv}` === val,
                    }))}
                  />

                  <ThemedSelect
                    ariaLabel="Mode de cuisson"
                    placeholder="Mode de cuisson"
                    value={selectedStudioFields.bakingMode ? studioConfig.bakingMode : ''}
                    onChange={(val) => {
                      if (!val) return;
                      markStudioField('bakingMode');
                      updateStudioConfig({
                        ...studioConfig,
                        bakingMode: val as BakingMode,
                      });
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-2.5 py-2 text-[13px] min-h-[40px]"
                    labelClassName="leading-[20px]"
                    menuAlign="right"
                    options={BAKING_MODE_OPTIONS.map((m) => ({
                      value: m.id,
                      label: m.label,
                      checked: !selectedStudioFields.bakingMode && studioConfig.bakingMode === m.id,
                    }))}
                  />
                </div>

                {(studioConfig.bakingMode === 'four_statique' ||
                  studioConfig.bakingMode === 'four_chaleur_tournante') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateStudioConfig({
                          ...studioConfig,
                          steamInjection: !studioConfig.steamInjection,
                        })
                      }
                      className={`rounded-lg px-2.5 py-1.5 text-[13px] leading-[18px] font-medium border ${
                        studioConfig.steamInjection
                          ? 'bg-[#2A2735] border-[#9D4EDD] text-[#9D4EDD]'
                          : 'bg-[#211F29] border-[#343041] text-[#a39bb5]'
                      }`}
                    >
                      Coup de buée : {studioConfig.steamInjection ? 'Oui' : 'Non'}
                    </button>
                  </div>
                )}

                {/* Ajouts / Ingrédients secondaires */}
                <div className="space-y-2 pt-1">
                  <ThemedSelect
                    ariaLabel="Ajouts & Ingrédients secondaires (graines, noix, olives...)"
                    placeholder="Ajouts & Ingrédients secondaires (graines, noix, olives...)"
                    value=""
                    onChange={(val) => {
                      if (!val) return;
                      toggleStudioAddon(val as AddonId);
                    }}
                    triggerClassName="bg-[#211F29] rounded-lg px-3 py-2 text-[13px] min-h-[40px]"
                    options={ADDON_SPECS.map((spec) => ({
                      value: spec.id,
                      label: spec.name,
                      checked: studioConfig.addons.includes(spec.id),
                    }))}
                  />
                  {studioConfig.addons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {studioConfig.addons.map((id) => {
                        const spec = ADDON_SPECS.find((s) => s.id === id);
                        if (!spec) return null;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => toggleStudioAddon(id)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#2A2735] border border-[#9D4EDD] px-2 py-1 text-[12px] font-medium text-[#9D4EDD] hover:bg-[#9D4EDD]/15"
                          >
                            {spec.name}
                            <X className="w-3 h-3" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Live Formatted Preview */}
              <div
                className={`lg:col-span-6 rounded-xl bg-[#16151A] border p-4 space-y-4 transition-colors ${
                  justSynced ? 'border-[#FBBF24]/65' : 'border-[#FBBF24]/25'
                }`}
              >
                <div className="w-[733px] max-w-full mr-0 mb-[15px] ml-[4px] flex flex-wrap items-center justify-between gap-2 border-none pb-2.5">
                  <h3 className="ml-[10px] mt-[9px] text-sm font-bold text-[#a39bb5]">
                    Aperçu en direct · <span className="text-[#a39bb5] font-bold">{studioPreviewDetails.templateLabel}</span>
                  </h3>
                  <span className="ml-0 mr-[4px] text-[13px] leading-[20px] text-[#a39bb5] font-mono-num font-semibold">
                    {studioPreviewEntry.summaryHydration}% hydr. · {studioPreviewEntry.summaryWeightG} g
                  </span>
                </div>

                <div className="relative rounded-xl bg-[#211F29] border border-dashed border-[#FBBF24]/30 p-4 space-y-3 text-xs">
                  <div className="border-b border-[#FBBF24]/20 pb-2 flex items-center justify-between gap-2">
                    <h4 className="text-[14px] leading-[20px] font-normal text-[#a39bb5] ml-[-1px]">
                      {studioPreviewEntry.title}
                    </h4>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-[#16151A] rounded-lg p-2 border border-[#38BDF8]/25">
                      <p className="text-[13px] leading-[18px] text-[#a39bb5]">Hydratation</p>
                      <p className="text-sm font-bold font-mono-num text-[#a39bb5]">
                        {studioPreviewEntry.summaryHydration}%
                      </p>
                    </div>
                    <div className="bg-[#16151A] rounded-lg p-2 border border-[#E0AAFF]/25">
                      <p className="text-[13px] leading-[18px] text-[#a39bb5]">Eau &amp; Poids</p>
                      <p className="text-sm font-bold font-mono-num text-[#a39bb5]">
                        {studioPreviewEntry.summaryWeightG}g
                      </p>
                    </div>
                    <div className="bg-[#16151A] rounded-lg p-2 border border-[#FBBF24]/25">
                      <p className="text-[13px] leading-[18px] text-[#a39bb5]">Cuisson</p>
                      <p className="text-sm font-bold font-mono-num text-[#a39bb5]">
                        {studioPreviewDetails.bakingTempC}°C
                      </p>
                    </div>
                  </div>

                  {studioPreviewDetails.template === 'editorial' && (
                    <div className="space-y-1 text-[#a39bb5]">
                      {studioPreviewDetails.configMetadata.slice(0, 4).map((line, idx) => (
                        <p key={idx} className="text-[13px] leading-[20px]">• {line}</p>
                      ))}
                    </div>
                  )}

                  {studioPreviewDetails.template === 'baker_sheet' && (
                    <div className="space-y-1 text-[#a39bb5]">
                      <p className="font-bold text-[#a39bb5] text-[13px] leading-[20px]">
                        Feuille de pesée ({studioPreviewDetails.bakerFormula.length} lignes) :
                      </p>
                      {studioPreviewDetails.bakerFormula.map((line, idx) => (
                        <p key={idx} className="text-[#a39bb5] text-[13px] leading-[20px]">
                          • {line}
                        </p>
                      ))}
                    </div>
                  )}

                  {studioPreviewDetails.template === 'timeline' && (
                    <div className="space-y-1 text-[#a39bb5]">
                      <p className="font-bold text-[#a39bb5] text-[13px] leading-[20px]">
                        Chronologie ({studioPreviewDetails.steps.length} étapes) :
                      </p>
                      {studioPreviewDetails.steps.slice(0, 5).map((step, idx) => (
                        <p key={idx} className="text-[#a39bb5] text-[13px] leading-[20px]">
                          {idx + 1}. {step}
                        </p>
                      ))}
                    </div>
                  )}

                  {studioPreviewDetails.template === 'compact_card' && (
                    <div className="space-y-1 text-[#a39bb5]">
                      <p className="font-bold text-[#a39bb5] text-[13px] leading-[20px]">
                        Pesée ({studioPreviewDetails.ingredients.length} ingrédients)
                      </p>
                      {studioPreviewDetails.ingredients.map((ing, idx) => (
                        <p key={idx} className="text-[#a39bb5] text-[13px] leading-[20px]">
                          • {ing}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddCombinationToCarnet(
                        studioConfig,
                        studioPreviewEntry.title,
                        studioTemplate
                      )
                    }
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 px-4 py-2.5 text-[13px] leading-[18px] font-bold transition-colors hover:bg-[#A855F7] hover:text-[13px] hover:leading-[18px] hover:text-[#fbbf24] hover:font-bold focus-visible:text-[13px] focus-visible:leading-[18px] focus-visible:text-[#fbbf24] focus-visible:font-bold active:text-[13px] active:leading-[18px] active:text-[#fbbf24] active:font-bold min-h-[40px] ${
                      justAddedToCarnet ? 'text-[#fbbf24]' : 'text-[#e2dcf0]'
                    }`}
                  >
                    <Plus className="w-4 h-4 text-[#FBBF24]" />
                    Mettre en forme dans le Carnet
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadConfig(studioConfig)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#343041] px-3 py-2.5 text-[13px] leading-[18px] font-normal text-[#e2dcf0] hover:border-[#FBBF24]/50 hover:text-[#fbbf24] focus-visible:text-[#fbbf24] active:text-[#fbbf24] transition-colors min-h-[40px]"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#E0AAFF]" />
                    Configurateur
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#FBBF24]/20 text-xs w-[732px] max-w-full ml-[4px]">
                  <div className="flex items-center gap-1">
                    <span className="font-['Plus_Jakarta_Sans'] text-[14px] leading-[18px] font-normal text-[#a39bb5] pl-0 ml-0 mr-1">Export direct :</span>
                    {(['png', 'jpeg', 'webp', 'pdf'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          void handleExportFormat(studioPreviewEntry, fmt, studioTemplate)
                        }
                        className="rounded-md bg-[#2A2735] border border-[#343041] px-2 py-1 text-[13px] leading-[18px] font-semibold text-[#a39bb5] hover:border-[#FBBF24]/60 uppercase"
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void handleNativeShare(studioPreviewEntry, true, studioTemplate)
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-[#2A2735] border border-[#343041] px-2.5 py-1 text-[13px] leading-[18px] text-[#a39bb5] hover:border-[#38BDF8]/60"
                    >
                      <Share2 className="w-3 h-3 text-[#38BDF8]" />
                      Partager
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintEntry(studioPreviewEntry)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#2A2735] border border-[#343041] px-2.5 py-1 text-[13px] leading-[18px] text-[#a39bb5] hover:border-[#FBBF24]/60"
                    >
                      <Printer className="w-3 h-3 text-[#FBBF24]" />
                      Imprimer
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Saved Journal Entries */}
        {entries.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 p-8 text-center space-y-3">
            <h2 className="text-lg font-semibold text-[#F8FAFC] font-display">Aucune fournée enregistrée</h2>
            <p className="text-sm text-[#a39bb5] max-w-md mx-auto">
              Enregistrez votre recette en cours après cuisson ou créez une combinaison du configurateur ci-dessus.
            </p>
            <button
              type="button"
              onClick={openComposer}
              className="inline-flex items-center gap-2 rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 px-4 py-2.5 text-xs font-semibold text-[#F8FAFC] hover:bg-[#A855F7]"
            >
              <Plus className="w-4 h-4 text-[#FBBF24]" />
              Ajouter ma première fournée
            </button>
          </div>
        ) : (
          <section aria-label="Fournées enregistrées" className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FBBF24]/20 w-[785px] max-w-full h-[30px] pl-0 pr-0 pt-0 pb-[10px] ml-[19px]">
              <h2 className="text-[15px] leading-[20px] font-bold text-[#a39bb5] font-['Plus_Jakarta_Sans'] flex items-center gap-2 pl-0 w-[230.062px] ml-[3px]">
                <Star className="w-4 h-4 text-[#FBBF24] fill-[#FBBF24] shrink-0" />
                Mes recettes &amp; fournées
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 ml-[-12px]">
              {entries.map((entry, idx) => {
                const resolved = resolveRecipeDetails(entry);
                const isExportMenuOpen =
                  openMenu?.entryId === entry.id && openMenu.kind === 'export';
                const isShareMenuOpen =
                  openMenu?.entryId === entry.id && openMenu.kind === 'share';

                return (
                  <article
                    key={entry.id}
                    className={`rounded-2xl bg-[#211F29] border border-[#FBBF24]/25 overflow-hidden flex flex-col mr-[20px] w-[388px] ${
                      idx === 0 ? 'ml-[27px]' : idx === 1 ? 'ml-[17px]' : 'ml-[20px]'
                    }`}
                  >
                    <div className="relative h-44 bg-[#16151A]">
                      {entry.photoDataUrl && (
                        <img
                          src={entry.photoDataUrl}
                          alt={entry.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#211F29] via-[#211F29]/30 to-transparent" />
                      {entry.importedFromWeb && (
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          <span className="rounded-md bg-[#16151A]/85 border border-[#343041] px-2 py-0.5 text-[10px] font-semibold text-[#a39bb5]">
                            Web · {entry.sourceName || 'Source'}
                          </span>
                        </div>
                      )}
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 w-[345px] ml-[4px]">
                        <div>
                          <h3 className="text-[14px] leading-[22px] font-bold text-[#a39bb5] leading-snug">
                            {entry.title}
                          </h3>
                          <p className="text-[13px] leading-[20px] text-[#a39bb5]">
                            {new Date(entry.createdAt).toLocaleDateString('fr-FR', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < entry.rating
                                  ? 'text-[#FBBF24] fill-[#FBBF24]'
                                  : 'text-[#343041]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3 w-[376px] max-w-full text-left mr-0 ml-[4px]">
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="rounded-lg bg-[#16151A] border border-[#38BDF8]/25 p-2">
                            <p className="text-[12px] leading-[18px] text-[#a39bb5]">Hydratation</p>
                            <p className="font-bold text-[#a39bb5] font-mono-num text-[13px] leading-[20px]">
                              {entry.summaryHydration}%
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#16151A] border border-[#E0AAFF]/25 p-2">
                            <p className="text-[12px] leading-[18px] text-[#a39bb5]">Poids total</p>
                            <p className="font-bold text-[#a39bb5] font-mono-num text-[13px] leading-[20px]">
                              {entry.summaryWeightG} g
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#16151A] border border-[#FBBF24]/25 p-2">
                            <p className="text-[12px] leading-[18px] text-[#a39bb5]">Cuisson</p>
                            <p className="font-bold text-[#a39bb5] font-mono-num text-[13px] leading-[20px]">
                              {resolved.bakingTempC}°C
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1 text-xs text-[#a39bb5] rounded-lg bg-[#16151A]/60 border border-dashed border-[#343041] p-3">
                          <p className="line-clamp-2 text-[13px] leading-[20px] text-[#a39bb5]">
                            <span className="font-semibold text-[#a39bb5]">
                              Mie :{' '}
                            </span>
                            {entry.crumbNotes}
                          </p>
                          <p className="line-clamp-2 text-[13px] leading-[20px] text-[#a39bb5]">
                            <span className="font-semibold text-[#a39bb5]">
                              Croûte :{' '}
                            </span>
                            {entry.crustNotes}
                          </p>
                          <p className="text-[13px] leading-[20px] text-[#a39bb5] pt-0.5">
                            {getFermentationSummary(entry.config)} ·{' '}
                            {getBakingModeDescription(entry.config)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#FBBF24]/20">
                        <button
                          type="button"
                          onClick={() => setDetailEntry(entry)}
                          className="rounded-lg bg-[#2A2735] border border-[#FBBF24]/30 px-3 py-1.5 text-[12px] leading-[20px] font-medium text-[#a39bb5] hover:border-[#FBBF24]/60"
                        >
                          Fiche complète
                        </button>

                        {/* Export dropdown */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenu(
                                isExportMenuOpen ? null : { entryId: entry.id, kind: 'export' }
                              );
                            }}
                            disabled={exportingId === entry.id}
                            className="inline-flex items-center justify-center rounded-lg bg-[#2A2735] border border-[#343041] p-2 text-[#a39bb5] hover:border-[#E0AAFF]/50 disabled:opacity-50"
                            title="Exporter"
                            aria-label="Exporter"
                          >
                            {exportingId === entry.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E0AAFF]" />
                            ) : (
                              <Download className="w-3.5 h-3.5 text-[#E0AAFF]" />
                            )}
                          </button>
                          {isExportMenuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute bottom-full left-0 mb-2 w-44 rounded-xl bg-[#16151A] border border-[#FBBF24]/30 shadow-2xl p-1.5 z-30 space-y-0.5"
                            >
                              {(['png', 'jpeg', 'webp'] as ImageExportFormat[]).map((fmt) => (
                                <button
                                  key={fmt}
                                  type="button"
                                  onClick={() =>
                                    void handleExportFormat(entry, fmt, resolved.template)
                                  }
                                  className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#a39bb5] hover:bg-[#2A2735]"
                                >
                                  <FileImage className="w-3.5 h-3.5 text-[#E0AAFF]" />
                                  Image {fmt.toUpperCase()}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  void handleExportFormat(entry, 'pdf', resolved.template)
                                }
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#a39bb5] hover:bg-[#2A2735]"
                              >
                                <FileText className="w-3.5 h-3.5 text-[#FBBF24]" />
                                Document PDF
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Share dropdown */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenu(
                                isShareMenuOpen ? null : { entryId: entry.id, kind: 'share' }
                              );
                            }}
                            className="inline-flex items-center justify-center rounded-lg bg-[#2A2735] border border-[#343041] p-2 text-[#a39bb5] hover:border-[#38BDF8]/50"
                            title="Partager"
                            aria-label="Partager"
                          >
                            <Share2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                          </button>
                          {isShareMenuOpen && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute bottom-full left-0 mb-2 w-52 rounded-xl bg-[#16151A] border border-[#FBBF24]/30 shadow-2xl p-1.5 z-30 space-y-0.5"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  void handleNativeShare(entry, true, resolved.template)
                                }
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#a39bb5] hover:bg-[#2A2735]"
                              >
                                <Share2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                                Partager avec image
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCopyRecipe(entry, resolved.template)}
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#a39bb5] hover:bg-[#2A2735]"
                              >
                                {copiedId === entry.id ? (
                                  <Check className="w-3.5 h-3.5 text-[#38BDF8]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-[#E0AAFF]" />
                                )}
                                Copier le texte
                              </button>
                              <a
                                href={getMailtoShareUrl(entry, resolved.template)}
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#a39bb5] hover:bg-[#2A2735]"
                                onClick={() => setOpenMenu(null)}
                              >
                                <Mail className="w-3.5 h-3.5 text-[#FBBF24]" />
                                Envoyer par e-mail
                              </a>
                              <a
                                href={getWhatsAppShareUrl(entry, resolved.template)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#a39bb5] hover:bg-[#2A2735]"
                                onClick={() => setOpenMenu(null)}
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-[#9D4EDD]" />
                                Partager sur WhatsApp
                              </a>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handlePrintEntry(entry)}
                          className="inline-flex items-center justify-center rounded-lg bg-[#2A2735] border border-[#343041] p-2 text-[#a39bb5] hover:border-[#FBBF24]/50"
                          title="Imprimer"
                          aria-label="Imprimer"
                        >
                          <Printer className="w-3.5 h-3.5 text-[#FBBF24]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onLoadConfig(entry.config)}
                          className="p-2 rounded-lg bg-[#2A2735] border border-[#343041] text-[#a39bb5] hover:text-[#9D4EDD] hover:border-[#9D4EDD]/50"
                          title="Charger dans le Configurateur"
                          aria-label={`Charger ${entry.title} dans le configurateur`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="ml-auto p-2 rounded-lg bg-[#2A2735] border border-[#343041] text-[#a39bb5] hover:text-[#FBBF24]"
                          title="Supprimer cette fiche"
                          aria-label={`Supprimer ${entry.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Full Detail / Preview Modal */}
        {detailEntry && detailResolved && (
          <div
            className="fixed inset-0 z-50 bg-[#16151A]/75 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={detailEntry.title}
          >
            <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#211F29] border border-[#FBBF24]/30 p-5 sm:p-6 space-y-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-[#FBBF24]/20 pb-3">
                <div>
                  <h2 className="text-[15px] leading-[20px] font-bold font-['Plus_Jakarta_Sans'] text-[#a39bb5] mt-0.5">
                    {detailEntry.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailEntry(null)}
                  className="p-2 rounded-lg text-[#a39bb5] hover:bg-[#2A2735]"
                  aria-label="Fermer la fiche"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Template switcher inside modal */}
              <div className="flex flex-wrap items-center gap-1.5">
                {RECIPE_FORMAT_TEMPLATES.map((tpl) => {
                  const active = detailResolved.template === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleChangeEntryTemplate(detailEntry, tpl.id)}
                      className={`rounded-lg px-3 py-1.5 text-[12.5px] leading-[18px] font-medium border transition-colors text-[#a39bb5] ${
                        active
                          ? 'bg-[#2A2735] border-[#9D4EDD]'
                          : 'bg-[#16151A] border-[#343041]'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded-xl bg-[#16151A] border border-[#38BDF8]/30 p-3">
                  <Droplets className="w-3.5 h-3.5 text-[#38BDF8] mx-auto mb-1" />
                  <p className="text-[12px] uppercase text-[#a39bb5] font-semibold">Hydratation</p>
                  <p className="text-[14px] leading-[20px] font-bold text-[#a39bb5] font-mono-num">
                    {detailEntry.summaryHydration} %
                  </p>
                </div>
                <div className="rounded-xl bg-[#16151A] border border-[#E0AAFF]/30 p-3">
                  <Wheat className="w-3.5 h-3.5 text-[#E0AAFF] mx-auto mb-1" />
                  <p className="text-[12px] leading-[16px] uppercase text-[#a39bb5] font-semibold">Poids &amp; Eau</p>
                  <p className="text-[14px] leading-[20px] font-bold text-[#a39bb5] font-mono-num">
                    {detailEntry.summaryWeightG} g · {detailResolved.waterTempC}°C
                  </p>
                </div>
                <div className="rounded-xl bg-[#16151A] border border-[#FBBF24]/30 p-3">
                  <Flame className="w-3.5 h-3.5 text-[#FBBF24] mx-auto mb-1" />
                  <p className="text-[12px] leading-[16px] uppercase text-[#a39bb5] font-semibold">Cuisson</p>
                  <p className="text-[14px] leading-[20px] font-bold text-[#a39bb5] font-mono-num">
                    {detailResolved.bakingTempC}°C · {detailResolved.bakingMinutes} min
                  </p>
                </div>
              </div>

              {(detailResolved.template === 'editorial' ||
                detailResolved.template === 'compact_card') &&
                detailResolved.configMetadata.length > 0 && (
                  <div className="rounded-xl bg-[#16151A] border border-dashed border-[#343041] p-4 space-y-1 text-xs text-[#a39bb5]">
                    {detailResolved.configMetadata.map((line, idx) => (
                      <p key={idx} className="text-[13px] leading-[20px]">• {line}</p>
                    ))}
                  </div>
                )}

              <div className="rounded-xl bg-[#16151A] border border-dashed border-[#FBBF24]/25 py-4 pr-4 pl-[24px] ml-0 space-y-1.5 text-xs text-[#a39bb5]">
                <p className="text-[13px] leading-[20px]">
                  <strong className="font-normal text-[#a39bb5]">Mie :</strong> {detailEntry.crumbNotes}
                </p>
                <p className="text-[13px] leading-[20px]">
                  <strong className="font-normal text-[#a39bb5]">Croûte :</strong> {detailEntry.crustNotes}
                </p>
                {detailEntry.adjustments && (
                  <p className="text-[13px] leading-[20px]">
                    <strong className="font-normal text-[#a39bb5]">À ajuster :</strong>{' '}
                    {detailEntry.adjustments}
                  </p>
                )}
              </div>

              {detailResolved.template !== 'timeline' && (
                <div className="space-y-2">
                  <h3 className="ml-[7px] text-sm font-bold text-[#a39bb5] border-b border-[#FBBF24]/20 pb-1 flex items-center gap-2">
                    <Wheat className="w-3.5 h-3.5 text-[#FBBF24]" />
                    {detailResolved.template === 'baker_sheet'
                      ? 'Feuille de pesée & pourcentages boulangers'
                      : 'Ingrédients'}
                  </h3>
                  <ul className="list-disc pl-5 ml-[7px] space-y-1 text-xs text-[#a39bb5]">
                    {(detailResolved.template === 'baker_sheet'
                      ? detailResolved.bakerFormula
                      : detailResolved.ingredients
                    ).map((item, idx) => (
                      <li key={idx} className="text-[13px] leading-[20px]">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(detailResolved.template === 'editorial' ||
                detailResolved.template === 'timeline') && (
                <div className="space-y-2">
                  <h3 className="ml-[7px] text-sm font-bold text-[#a39bb5] border-b border-[#FBBF24]/20 pb-1 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#38BDF8]" />
                    Étapes de préparation
                  </h3>
                  <ol className="list-decimal pl-5 ml-0 space-y-1.5 text-xs text-[#a39bb5]">
                    {detailResolved.steps.map((step, idx) => (
                      <li
                        key={idx}
                        className={`text-[13px] leading-[20px]${idx === 0 ? ' ml-[6px]' : ''}`}
                      >
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {detailEntry.sourceUrl && (
                <p className="text-[11px] text-[#a39bb5]">
                  Source :{' '}
                  <a
                    href={detailEntry.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#a39bb5] hover:underline"
                  >
                    {detailEntry.sourceName || detailEntry.sourceUrl}
                  </a>
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#FBBF24]/20">
                <div className="flex flex-wrap items-center gap-1.5">
                  {detailEntry.id.startsWith('preview_') && (
                    <button
                      type="button"
                      onClick={() =>
                        handleAddCombinationToCarnet(
                          detailEntry.config,
                          detailEntry.title,
                          detailResolved.template
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 px-4 py-2 text-xs font-semibold text-[#a39bb5] hover:bg-[#A855F7]"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#FBBF24]" />
                      Ajouter au Carnet
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePrintEntry(detailEntry)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#FBBF24]/45 px-3.5 py-2 text-xs font-semibold text-[#a39bb5] hover:bg-[#FBBF24]/15 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimer
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleExportFormat(detailEntry, 'pdf', detailResolved.template)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#343041] px-3 py-2 text-xs font-medium text-[#a39bb5] hover:border-[#FBBF24]/50"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#FBBF24]" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleExportFormat(detailEntry, 'png', detailResolved.template)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#343041] px-3 py-2 text-xs font-medium text-[#a39bb5] hover:border-[#E0AAFF]/50"
                  >
                    <FileImage className="w-3.5 h-3.5 text-[#E0AAFF]" />
                    PNG
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyRecipe(detailEntry, detailResolved.template)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#343041] px-3 py-2 text-xs font-medium text-[#a39bb5] hover:border-[#38BDF8]/50"
                >
                  <Copy className="w-3.5 h-3.5 text-[#38BDF8]" />
                  Copier
                </button>
              </div>
            </div>
          </div>
        )}

        {/* New Bake Composer Modal */}
        {composerOpen && (
          <div
            className="fixed inset-0 z-50 bg-[#16151A]/75 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Nouvelle fournée"
          >
            <form
              onSubmit={handleSubmit}
              className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#211F29] border border-[#FBBF24]/30 p-5 sm:p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#FBBF24]/20 pb-3">
                <h2 className="text-[14px] leading-[20px] font-bold font-['Plus_Jakarta_Sans'] text-[#a39bb5] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FBBF24]" />
                  Enregistrer une fournée dans le Carnet
                </h2>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="p-2 rounded-lg text-[#a39bb5] hover:text-[#F8FAFC] hover:bg-[#2A2735]"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <label className="block space-y-1">
                <span className="ml-[12px] text-[13px] leading-[20px] font-medium text-[#a39bb5]">Titre de la recette</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl bg-[#16151A] border border-[#343041] px-3 py-2 text-[13px] leading-[20px] text-[#a39bb5] focus:outline-none focus:border-[#9D4EDD]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="ml-[12px] text-[13px] leading-[20px] font-medium text-[#a39bb5]">Note</span>
                  <div className="flex items-center gap-1 pt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1"
                        aria-label={`Note ${star} sur 5`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= rating
                              ? 'text-[#FBBF24] fill-[#FBBF24]'
                              : 'text-[#343041]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="block space-y-1">
                  <span className="ml-[12px] text-[13px] leading-[20px] font-medium text-[#a39bb5]">Gabarit de mise en forme</span>
                  <ThemedSelect
                    value={composerTemplate}
                    onChange={(val) => setComposerTemplate(val as RecipeFormatTemplate)}
                    ariaLabel="Gabarit de mise en forme"
                    triggerClassName="bg-[#16151A] rounded-xl px-3 py-2 text-[13px] leading-[20px] min-h-[40px]"
                    options={RECIPE_FORMAT_TEMPLATES.map((tpl) => ({
                      value: tpl.id,
                      label: tpl.label,
                    }))}
                  />
                </div>
              </div>

              <label className="block space-y-1">
                <span className="ml-[12px] text-[13px] leading-[20px] font-medium text-[#a39bb5]">Notes sur la mie</span>
                <textarea
                  rows={2}
                  value={crumbNotes}
                  onChange={(e) => setCrumbNotes(e.target.value)}
                  className="w-full rounded-xl bg-[#16151A] border border-[#343041] px-3 py-2 text-[13px] leading-[20px] text-[#a39bb5] focus:outline-none focus:border-[#9D4EDD]"
                />
              </label>

              <label className="block space-y-1">
                <span className="ml-[12px] text-[13px] leading-[20px] font-medium text-[#a39bb5]">Notes sur la croûte</span>
                <textarea
                  rows={2}
                  value={crustNotes}
                  onChange={(e) => setCrustNotes(e.target.value)}
                  className="w-full rounded-xl bg-[#16151A] border border-[#343041] px-3 py-2 text-[13px] leading-[20px] text-[#a39bb5] focus:outline-none focus:border-[#9D4EDD]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#a39bb5]">Ajustements pour la prochaine fois</span>
                <input
                  type="text"
                  value={adjustments}
                  onChange={(e) => setAdjustments(e.target.value)}
                  className="w-full rounded-xl bg-[#16151A] border border-[#343041] px-3 py-2 text-xs text-[#F8FAFC] focus:outline-none focus:border-[#9D4EDD]"
                />
              </label>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2A2735] border border-[#FBBF24]/30 px-3.5 py-2 text-xs font-medium text-[#F8FAFC] hover:border-[#FBBF24]/60"
                >
                  <Camera className="w-3.5 h-3.5 text-[#E0AAFF]" />
                  {photoDataUrl ? 'Photo ajoutée' : 'Ajouter une photo'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#FBBF24]/20">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-xl bg-[#2A2735] border border-[#343041] px-4 py-2.5 text-xs font-medium text-[#F8FAFC] hover:bg-[#343041] min-h-[44px]"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 px-5 py-2.5 text-xs font-semibold text-[#F8FAFC] hover:bg-[#A855F7] min-h-[44px]"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Dedicated Printable A4 Recipe Sheet (hidden normally, visible on print OR inside Print Preview overlay) */}
      {activePrintEntry && activePrintDetails && (
        <div
          className={
            printPreviewOpen
              ? 'print-only fixed inset-0 z-[70] bg-[#16151A]/85 backdrop-blur-sm overflow-y-auto p-4 sm:p-6'
              : 'hidden print:block print-only'
          }
          role={printPreviewOpen ? 'dialog' : undefined}
          aria-modal={printPreviewOpen ? true : undefined}
          aria-label="Aperçu d'impression A4"
        >
          {printPreviewOpen && (
            <div className="no-print mx-auto max-w-[780px] mb-4 rounded-2xl bg-[#211F29] border border-[#FBBF24]/30 p-4 flex flex-col gap-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FBBF24]/20 pb-2.5">
                <div>
                  <h2 className="text-sm font-bold font-['Plus_Jakarta_Sans'] text-[#a39bb5]">
                    Aperçu d’impression A4 · <span className="text-[#a39bb5]">{activePrintEntry.title}</span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closePrintPreview}
                  className="p-2 rounded-lg text-[#a39bb5] hover:text-[#F8FAFC] hover:bg-[#2A2735]"
                  aria-label="Fermer l'aperçu d'impression"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {printHtmlUrl && (
                  <a
                    href={printHtmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      setPrintNotice(
                        'Fiche ouverte dans un nouvel onglet pour lancer la boîte d’impression du navigateur.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 px-4 py-2 text-xs font-semibold text-[#dadada] hover:bg-[#A855F7] transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#FBBF24]" />
                    Ouvrir pour imprimer
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    exportPrintableHtml(activePrintEntry, activePrintDetails.template);
                    setPrintNotice(
                      'Fiche HTML imprimable téléchargée. Ouvrez-la dans votre navigateur pour imprimer.'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2A2735] border border-[#FBBF24]/30 px-3.5 py-2 text-xs font-medium text-[#a39bb5] hover:border-[#FBBF24]/60 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-[#E0AAFF]" />
                  Fiche HTML imprimable
                </button>
              </div>

              {printNotice && (
                <div
                  role="status"
                  className="rounded-xl border border-[#9D4EDD]/35 bg-[#9D4EDD]/10 px-3.5 py-2.5 text-xs text-[#FBBF24]"
                >
                  {printNotice}
                </div>
              )}
            </div>
          )}

          <section className="print-sheet mx-auto max-w-[780px] rounded-2xl bg-white text-gray-900 p-6 sm:p-10 space-y-5 shadow-2xl">
            <div className="border-b-2 border-gray-900 pb-3 flex items-end justify-between gap-4">
              <div>
                <p className="text-[0px] leading-[20px] font-['Plus_Jakarta_Sans'] h-0 overflow-hidden uppercase tracking-widest text-gray-500">
                  Patapain · {activePrintDetails.templateLabel}
                </p>
                <h1 className="text-[21px] font-bold text-gray-900 mt-1">{activePrintEntry.title}</h1>
              </div>
              <div className="text-right text-xs text-gray-600 shrink-0">
                <p className="m-0 p-0 pb-[2px] text-[14px] font-bold">
                  {new Date(activePrintEntry.createdAt).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
                <p className="text-[0px] font-semibold mt-0.5">Note : {activePrintEntry.rating} / 5</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-sm">
              <div className="border border-gray-300 rounded-lg p-3">
                <p className="text-[14px] font-bold text-[#000000] uppercase">Hydratation</p>
                <p className="text-lg font-bold text-gray-900">
                  {activePrintEntry.summaryHydration} %
                </p>
              </div>
              <div className="border border-gray-300 rounded-lg p-3">
                <p className="text-[14px] font-bold text-[#000000] uppercase">Poids &amp; Eau</p>
                <p className="text-lg font-bold text-gray-900">
                  {activePrintEntry.summaryWeightG} g · {activePrintDetails.waterTempC}°C
                </p>
              </div>
              <div className="border border-gray-300 rounded-lg p-3">
                <p className="text-[13px] font-bold text-[#000000] uppercase">Cuisson</p>
                <p className="text-lg font-bold text-gray-900">
                  {activePrintDetails.bakingTempC}°C · {activePrintDetails.bakingMinutes} min
                </p>
              </div>
            </div>

            {(activePrintDetails.template === 'editorial' ||
              activePrintDetails.template === 'compact_card') &&
              activePrintDetails.configMetadata.length > 0 && (
                <div className="border border-gray-300 rounded-lg p-4 space-y-1 text-xs text-gray-800">
                  <p className="font-bold text-gray-900 uppercase tracking-wide mb-1">
                    Paramètres de la combinaison
                  </p>
                  {activePrintDetails.configMetadata.map((line, idx) => (
                    <p key={idx}>• {line}</p>
                  ))}
                </div>
              )}

            <div className="border border-gray-300 rounded-lg p-4 space-y-1.5 text-sm">
              <p>
                <strong className="font-normal">Mie :</strong> {activePrintEntry.crumbNotes}
              </p>
              <p>
                <strong className="font-normal">Croûte :</strong> {activePrintEntry.crustNotes}
              </p>
              {activePrintEntry.adjustments && (
                <p>
                  <strong className="font-normal">À ajuster :</strong> {activePrintEntry.adjustments}
                </p>
              )}
            </div>

            {activePrintDetails.template !== 'timeline' && (
              <div className="space-y-2">
                <h2 className="text-base font-bold text-gray-900 border-b border-gray-300 pb-1">
                  {activePrintDetails.template === 'baker_sheet'
                    ? 'Feuille de pesée & pourcentages boulangers'
                    : 'Ingrédients'}
                </h2>
                <ul className="list-disc pl-5 space-y-1 text-sm text-gray-800">
                  {(activePrintDetails.template === 'baker_sheet'
                    ? activePrintDetails.bakerFormula
                    : activePrintDetails.ingredients
                  ).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {(activePrintDetails.template === 'editorial' ||
              activePrintDetails.template === 'timeline') && (
              <div className="space-y-2">
                <h2 className="font-['Plus_Jakarta_Sans'] text-[15px] leading-[20px] ml-[17px] font-bold text-gray-900 border-none">
                  Étapes de préparation
                </h2>
                <ol className="list-decimal pl-5 space-y-1.5 text-sm text-gray-800">
                  {activePrintDetails.steps.map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {activePrintEntry.sourceUrl && (
              <p className="text-xs text-gray-500 pt-3 border-t border-gray-200">
                Source : {activePrintEntry.sourceName || 'Web'} — {activePrintEntry.sourceUrl}
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
};