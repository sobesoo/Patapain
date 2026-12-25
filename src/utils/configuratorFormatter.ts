import { ADDON_SPECS, BASE_TYPE_PRESETS, FLOUR_CATALOG } from '../data/flours';
import type {
  BakingMode,
  BakeLogEntry,
  BreadConfig,
  CalculatedRecipe,
  RecipeFormatTemplate,
} from '../types/bread';
import {
  calculateRecipe,
  formatDuration,
  getFermentLabel,
  getShapeSpec,
} from './breadEngine';

export interface FormatTemplateSpec {
  id: RecipeFormatTemplate;
  label: string;
  shortLabel: string;
  description: string;
}

export const RECIPE_FORMAT_TEMPLATES: FormatTemplateSpec[] = [
  {
    id: 'editorial',
    label: 'Fiche Complète',
    shortLabel: 'Complète',
    description: 'Présentation éditoriale : synthèse, paramètres du configurateur, ingrédients et étapes',
  },
  {
    id: 'baker_sheet',
    label: 'Feuille de Pesée (%)',
    shortLabel: 'Pesée %',
    description: 'Formule boulangère sur base 100 % farine, grammes exacts, T° de base et eau de coulage',
  },
  {
    id: 'timeline',
    label: 'Planning Pas à Pas',
    shortLabel: 'Planning',
    description: 'Chronologie opérationnelle des étapes, durées, gestes techniques et paliers de cuisson',
  },
  {
    id: 'compact_card',
    label: 'Carte Synthétique',
    shortLabel: 'Synthèse',
    description: 'Format condensé et visuel idéal pour partager une image ou résumer une fournée',
  },
];

const BAKING_MODE_LABELS: Record<BakingMode, string> = {
  four_statique: 'Four statique',
  four_chaleur_tournante: 'Chaleur tournante',
  cocotte_prechauffee: 'Cocotte préchauffée',
  cocotte_froide: 'Cocotte départ à froid',
  air_fryer: 'Air Fryer',
};

export function getBakingModeDescription(config: BreadConfig): string {
  const mode = BAKING_MODE_LABELS[config.bakingMode];
  if (config.bakingMode === 'four_statique' || config.bakingMode === 'four_chaleur_tournante') {
    return `${mode}${config.steamInjection ? ' avec coup de buée' : ''}`;
  }
  return mode;
}

export function getFlourSummary(config: BreadConfig): string {
  return config.flours
    .map((f) => {
      const spec = FLOUR_CATALOG.find((item) => item.id === f.flourId);
      return `${f.percentage}% ${spec?.shortName ?? f.flourId}`;
    })
    .join(' + ');
}

export function getFermentationSummary(config: BreadConfig): string {
  const mode = config.fermentationMode === '1_levee' ? '1 levée rapide' : '2 levées';
  if (config.fermentationMode === '1_levee') {
    return `${mode} (${config.fermentationEnv === 'etuve' ? 'étuve' : 'ambiante'})`;
  }
  if (config.fermentationEnv === 'froid') {
    return `${mode} · blocage froid ${config.coldProofHours}h`;
  }
  return `${mode} · ${config.fermentationEnv === 'etuve' ? 'étuve 27°C' : `${config.ambientTempC}°C`}`;
}

export function getKneadingLabel(config: BreadConfig): string {
  if (config.kneadingMethod === 'robot') return 'Pétrissage au robot';
  if (config.kneadingMethod === 'sans_petrissage') return 'Sans pétrissage (rabats doux)';
  return 'Pétrissage manuel';
}

export function buildConfigMetadataLines(
  config: BreadConfig,
  recipe: CalculatedRecipe
): string[] {
  const shapeSpec = getShapeSpec(config.shape);
  const baseLabel = BASE_TYPE_PRESETS[config.baseType].label;
  const activeAddons = config.isComposed
    ? ADDON_SPECS.filter((a) => config.addons.includes(a.id)).map((a) => a.name.split(' (')[0])
    : [];

  return [
    `Base : ${baseLabel}${activeAddons.length > 0 ? ` · Composé (${activeAddons.join(', ')})` : ' · Pain simple'}`,
    `Format : ${config.quantity} × ${config.unitWeightG} g (${shapeSpec.name})`,
    `Farines : ${getFlourSummary(config)} · Sel ${config.saltPct.toFixed(1)}%`,
    `Ferment : ${getFermentLabel(config.fermentType)} (pointage ${config.fermentDurationHours}h)`,
    `Pétrissage & Eau : ${getKneadingLabel(config)} · Eau à ${recipe.idealWaterTempC}°C (T° base ${recipe.baseTempC}°C)`,
    `Fermentation & Cuisson : ${getFermentationSummary(config)} · ${getBakingModeDescription(config)}`,
    `Durée totale estimée : ${formatDuration(recipe.totalLeadMinutes)} (ressuyage inclus)`,
  ];
}

export function buildBakerFormulaLines(
  config: BreadConfig,
  recipe: CalculatedRecipe
): string[] {
  const totalFlour = Math.max(1, recipe.ingredients.totalFlourG);
  const lines: string[] = [
    ...recipe.ingredients.flours.map(
      (f) => `${f.name} : ${f.weightG} g (${f.pct} % des farines)`
    ),
    `Eau de coulage à ${recipe.idealWaterTempC}°C : ${recipe.ingredients.waterG} g (${recipe.effectiveHydrationPct} %)`,
    `Sel fin : ${recipe.ingredients.saltG} g (${config.saltPct.toFixed(1)} %)`,
    `${recipe.ingredients.fermentLabel} : ${recipe.ingredients.fermentWeightG} g (${Number(
      ((recipe.ingredients.fermentWeightG / totalFlour) * 100).toFixed(1)
    )} %)`,
  ];

  if (recipe.ingredients.prefermentDetails) {
    const pf = recipe.ingredients.prefermentDetails;
    lines.push(
      `Pré-ferment (${pf.name}) : ${pf.flourG} g farine + ${pf.waterG} g eau${
        pf.yeastG > 0 ? ` + ${pf.yeastG} g levure` : ''
      } (${pf.leadHours}h avant)`
    );
  }

  for (const addon of recipe.ingredients.addons) {
    const pct = Math.round((addon.weightG / totalFlour) * 100);
    lines.push(`${addon.name} : ${addon.weightG} g (${pct} %)`);
  }

  if (recipe.ingredients.oilOrButterG) {
    lines.push(`Beurre doux / Huile : ${recipe.ingredients.oilOrButterG} g (8 %)`);
  }
  if (recipe.ingredients.sugarG) {
    lines.push(`Sucre / Miel : ${recipe.ingredients.sugarG} g (3 %)`);
  }

  return lines;
}

export function buildEntryFromConfig(
  config: BreadConfig,
  existingRecipe?: CalculatedRecipe,
  options?: {
    title?: string;
    template?: RecipeFormatTemplate;
    rating?: number;
    crumbNotes?: string;
    crustNotes?: string;
    adjustments?: string;
    photoDataUrl?: string;
    idPrefix?: string;
  }
): BakeLogEntry {
  const recipe = existingRecipe ?? calculateRecipe(config);
  const flourDesc = getFlourSummary(config);
  const fermentDesc = getFermentLabel(config.fermentType);
  const bakeDesc = getBakingModeDescription(config);

  const defaultCrumbNotes =
    config.baseType === 'mie'
      ? `Mie filante et très tendre (${flourDesc}), hydratée à ${recipe.effectiveHydrationPct}% avec ${fermentDesc.toLowerCase()}.`
      : `Mélange ${flourDesc} hydraté à ${recipe.effectiveHydrationPct}% (${fermentDesc.toLowerCase()}, ${getFermentationSummary(
          config
        )}).`;

  const defaultCrustNotes = `${bakeDesc} : ${recipe.bakingTempC}°C pendant ${recipe.bakingMinutes} min${
    recipe.lidOffMinutes ? ` (découvert à ${recipe.lidOffMinutes} min)` : ''
  }.`;

  const defaultAdjustments = `Eau de coulage à ${recipe.idealWaterTempC}°C (${getKneadingLabel(
    config
  ).toLowerCase()}) · Durée totale ${formatDuration(recipe.totalLeadMinutes)}.`;

  const ingredientsList = [
    ...recipe.ingredients.flours.map(
      (f) => `${f.weightG} g de farine ${f.name} (${f.pct} %)`
    ),
    `${recipe.ingredients.waterG} g d'eau à ${recipe.idealWaterTempC}°C`,
    `${recipe.ingredients.saltG} g de sel (${config.saltPct.toFixed(1)} %)`,
    `${recipe.ingredients.fermentWeightG} g de ${recipe.ingredients.fermentLabel}`,
    ...recipe.ingredients.addons.map((a) => `${a.weightG} g — ${a.name}`),
  ];

  if (recipe.ingredients.oilOrButterG) {
    ingredientsList.push(`${recipe.ingredients.oilOrButterG} g de beurre doux / huile`);
  }
  if (recipe.ingredients.sugarG) {
    ingredientsList.push(`${recipe.ingredients.sugarG} g de sucre ou miel`);
  }

  const stepsList = recipe.steps.map(
    (s) => `${s.title} (${formatDuration(s.durationMinutes)}) — ${s.instruction}`
  );

  return {
    id: `${options?.idPrefix ?? 'cfg'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    title: options?.title?.trim() || recipe.title,
    rating: options?.rating ?? 5,
    crumbNotes: options?.crumbNotes?.trim() || defaultCrumbNotes,
    crustNotes: options?.crustNotes?.trim() || defaultCrustNotes,
    adjustments: options?.adjustments?.trim() || defaultAdjustments,
    photoDataUrl: options?.photoDataUrl ?? recipe.coverImage,
    config: {
      ...config,
      flours: config.flours.map((f) => ({ ...f })),
      addons: [...config.addons],
    },
    summaryHydration: recipe.effectiveHydrationPct,
    summaryWeightG: recipe.ingredients.totalDoughWeightG,
    ingredientsList,
    stepsList,
    bakingTempC: recipe.bakingTempC,
    bakingMinutes: recipe.bakingMinutes,
    formatTemplate: options?.template ?? 'editorial',
    waterTempC: recipe.idealWaterTempC,
  };
}

