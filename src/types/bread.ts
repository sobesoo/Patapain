export type BreadBaseType =
  | 'tradition'
  | 'campagne'
  | 'blanc'
  | 'complet'
  | 'mie';

export type AddonId =
  | 'graines'
  | 'noix'
  | 'olives'
  | 'lardons'
  | 'fruits_secs'
  | 'fromage'
  | 'epices';

export type BreadShapeId =
  | 'baguette'
  | 'boule'
  | 'batard'
  | 'pave'
  | 'ficelle'
  | 'petit_pain'
  | 'moule';

export type FlourId =
  | 'T45'
  | 'T55'
  | 'T65'
  | 'T80'
  | 'T110'
  | 'T150'
  | 'epeautre'
  | 'petit_epeautre'
  | 'seigle_t130'
  | 'mais'
  | 'chataigne'
  | 'sans_gluten';

export type FermentType =
  | 'levure_fraiche'
  | 'levure_seche_active'
  | 'levure_seche_instantanee'
  | 'levain_liquide'
  | 'levain_dur'
  | 'levain_deshydrate'
  | 'poolish'
  | 'biga'
  | 'pate_fermentee';

export type KneadingMethod = 'manuel' | 'robot' | 'sans_petrissage';
export type WaterTempPreset = 'auto' | 'froide' | 'tiede' | 'chaude';

export type FermentationMode = '1_levee' | '2_levees';
export type FermentationEnv = 'ambiante' | 'etuve' | 'froid';

export type BakingMode =
  | 'four_statique'
  | 'four_chaleur_tournante'
  | 'cocotte_froide'
  | 'cocotte_prechauffee'
  | 'air_fryer';

export type GestureType =
  | 'preferment'
  | 'autolyse'
  | 'frasage'
  | 'rabats'
  | 'boulage'
  | 'faconnage'
  | 'grignage'
  | 'fermentation'
  | 'cuisson'
  | 'ressuyage';

export interface FlourSpec {
  id: FlourId;
  name: string;
  shortName: string;
  ashContent: string;
  idealHydration: number;
  hydrationRange: [number, number];
  strengthW: string;
  glutenLevel: 'Élevé' | 'Moyen' | 'Faible' | 'Nul';
  flavorProfile: string;
  usageTip: string;
  colorHex: string;
}

export interface FlourBlendItem {
  flourId: FlourId;
  percentage: number;
}

export interface AddonSpec {
  id: AddonId;
  name: string;
  defaultBakerPct: number;
  hydrationAdjustmentPct: number; // positive = absorbs more water, negative = brings moisture
  prepNote: string;
}

export interface BreadShapeSpec {
  id: BreadShapeId;
  name: string;
  defaultWeightG: number;
  minWeightG: number;
  maxWeightG: number;
  defaultQty: number;
  surfaceVolumeFactor: number; // <1 small/thin (faster bake), >1 large miche (longer bake)
  coolingMinutes: number;
}

export interface BreadConfig {
  // Étape A
  baseType: BreadBaseType;
  isComposed: boolean;
  addons: AddonId[];
  shape: BreadShapeId;
  quantity: number;
  unitWeightG: number;

  // Étape B
  flours: FlourBlendItem[];
  hydrationPct: number;
  manualHydrationOverride: boolean;
  saltPct: number;

  // Étape C
  fermentType: FermentType;
  fermentDurationHours: number; // influences yeast/starter dosage

  // Étape D
  ambientTempC: number;
  flourTempC: number;
  kneadingMethod: KneadingMethod;
  waterPreset: WaterTempPreset;

  // Étape E
  fermentationMode: FermentationMode;
  fermentationEnv: FermentationEnv;
  coldProofHours: number; // 12 to 18h when 'froid'

  // Étape F
  bakingMode: BakingMode;
  steamInjection: boolean;

  // Rétroplanning
  targetEatingTimeISO: string; // ISO local datetime string YYYY-MM-DDTHH:mm
}

export interface IngredientBreakdown {
  totalDoughWeightG: number;
  totalFlourG: number;
  flours: Array<{ flourId: FlourId; name: string; weightG: number; pct: number }>;
  waterG: number;
  saltG: number;
  fermentLabel: string;
  fermentWeightG: number;
  prefermentDetails?: {
    name: string;
    flourG: number;
    waterG: number;
    yeastG: number;
    leadHours: number;
  };
  addons: Array<{ id: AddonId; name: string; weightG: number; prepNote: string }>;
  oilOrButterG?: number;
  sugarG?: number;
}

export interface TimelineStep {
  id: string;
  title: string;
  phase: 'Préparation' | 'Pétrissage' | 'Fermentation' | 'Façonnage' | 'Cuisson' | 'Ressuyage';
  durationMinutes: number;
  startTimestamp: number;
  endTimestamp: number;
  instruction: string;
  voiceScript: string;
  gestureType: GestureType;
  tip?: string;
}

export interface CalculatedRecipe {
  title: string;
  subtitle: string;
  coverImage: string;
  recommendedHydrationPct: number;
  effectiveHydrationPct: number;
  baseTempC: number;
  idealWaterTempC: number;
  waterTempAdvice: string;
  bakingTempC: number;
  bakingMinutes: number;
  lidOffMinutes?: number;
  ingredients: IngredientBreakdown;
  steps: TimelineStep[];
  startTimestamp: number;
  endTimestamp: number;
  totalLeadMinutes: number;
}

export type RecipeFormatTemplate =
  | 'editorial'
  | 'baker_sheet'
  | 'timeline'
  | 'compact_card';

export interface BakeLogEntry {
  id: string;
  createdAt: string;
  title: string;
  rating: number;
  crumbNotes: string;
  crustNotes: string;
  adjustments: string;
  photoDataUrl?: string;
  config: BreadConfig;
  summaryHydration: number;
  summaryWeightG: number;
  sourceUrl?: string;
  sourceName?: string;
  ingredientsList?: string[];
  stepsList?: string[];
  bakingTempC?: number;
  bakingMinutes?: number;
  importedFromWeb?: boolean;
  formatTemplate?: RecipeFormatTemplate;
  waterTempC?: number;
}
