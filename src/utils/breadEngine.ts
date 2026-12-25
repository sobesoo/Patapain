import {
  ADDON_SPECS,
  BASE_TYPE_PRESETS,
  BREAD_IMAGES,
  BREAD_SHAPES,
  FLOUR_CATALOG,
} from '../data/flours';
import type {
  BreadConfig,
  CalculatedRecipe,
  FermentType,
  FlourId,
  TimelineStep,
} from '../types/bread';

export function getDefaultTargetEatingISO(): string {
  const now = new Date();
  const target = new Date(now.getTime() + 16 * 60 * 60 * 1000);
  target.setMinutes(30, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

export const DEFAULT_BREAD_CONFIG: BreadConfig = {
  baseType: 'campagne',
  isComposed: false,
  addons: [],
  shape: 'boule',
  quantity: 1,
  unitWeightG: 900,
  flours: [
    { flourId: 'T65', percentage: 65 },
    { flourId: 'T80', percentage: 25 },
    { flourId: 'seigle_t130', percentage: 10 },
  ],
  hydrationPct: 73,
  manualHydrationOverride: false,
  saltPct: 2.0,
  fermentType: 'levain_liquide',
  fermentDurationHours: 4,
  ambientTempC: 22,
  flourTempC: 20,
  kneadingMethod: 'manuel',
  waterPreset: 'auto',
  fermentationMode: '2_levees',
  fermentationEnv: 'froid',
  coldProofHours: 14,
  bakingMode: 'cocotte_prechauffee',
  steamInjection: true,
  targetEatingTimeISO: getDefaultTargetEatingISO(),
};

export function getFlourSpec(id: FlourId) {
  return FLOUR_CATALOG.find((f) => f.id === id) ?? FLOUR_CATALOG[2];
}

export function getShapeSpec(id: BreadConfig['shape']) {
  return BREAD_SHAPES.find((s) => s.id === id) ?? BREAD_SHAPES[1];
}

export function computeRecommendedHydration(config: BreadConfig): number {
  const totalPct = config.flours.reduce((acc, f) => acc + f.percentage, 0) || 100;
  let weighted = config.flours.reduce((acc, item) => {
    const spec = getFlourSpec(item.flourId);
    return acc + (spec.idealHydration * item.percentage) / totalPct;
  }, 0);

  if (config.baseType === 'mie') {
    weighted = Math.max(58, weighted - 4);
  }

  if (config.isComposed && config.addons.length > 0) {
    for (const addonId of config.addons) {
      const addon = ADDON_SPECS.find((a) => a.id === addonId);
      if (addon) weighted += addon.hydrationAdjustmentPct;
    }
  }

  return Math.round(Math.min(95, Math.max(54, weighted)));
}

export function getFermentLabel(type: FermentType): string {
  const labels: Record<FermentType, string> = {
    levure_fraiche: 'Levure boulangère fraîche',
    levure_seche_active: 'Levure sèche active',
    levure_seche_instantanee: 'Levure sèche instantanée',
    levain_liquide: 'Levain naturel liquide (100%)',
    levain_dur: 'Levain naturel dur (50%)',
    levain_deshydrate: 'Levain déshydraté',
    poolish: 'Poolish (pré-ferment liquide)',
    biga: 'Biga (pré-ferment ferme)',
    pate_fermentee: 'Pâte fermentée',
  };
  return labels[type];
}

export function calculateRecipe(config: BreadConfig): CalculatedRecipe {
  const shapeSpec = getShapeSpec(config.shape);
  const recommendedHydrationPct = computeRecommendedHydration(config);
  const effectiveHydrationPct = config.manualHydrationOverride
    ? config.hydrationPct
    : recommendedHydrationPct;

  const totalDoughTargetG = Math.max(120, config.quantity * config.unitWeightG);

  // Baker's percentage sum relative to total flour (100%)
  const activeAddons = config.isComposed
    ? ADDON_SPECS.filter((a) => config.addons.includes(a.id))
    : [];
  const addonsBakerPct = activeAddons.reduce((s, a) => s + a.defaultBakerPct, 0);

  // Enriched mie adds ~8% butter/oil + ~3% sugar
  const enrichmentPct = config.baseType === 'mie' ? 11 : 0;

  // Yeast / Levain baker percentage scaled inversely by fermentation duration & cold proof
  const durationFactor = Math.max(0.55, Math.min(1.6, 3.5 / Math.max(1.5, config.fermentDurationHours)));
  const coldFactor = config.fermentationEnv === 'froid' ? 0.78 : 1.0;

  let fermentBakerPct = 1.2;
  switch (config.fermentType) {
    case 'levure_fraiche':
      fermentBakerPct = Number((1.4 * durationFactor * coldFactor).toFixed(2));
      break;
    case 'levure_seche_active':
      fermentBakerPct = Number((0.6 * durationFactor * coldFactor).toFixed(2));
      break;
    case 'levure_seche_instantanee':
      fermentBakerPct = Number((0.48 * durationFactor * coldFactor).toFixed(2));
      break;
    case 'levain_liquide':
      fermentBakerPct = Math.round(18 * (config.fermentationEnv === 'froid' ? 0.9 : 1.05));
      break;
    case 'levain_dur':
      fermentBakerPct = Math.round(16 * (config.fermentationEnv === 'froid' ? 0.9 : 1.05));
      break;
    case 'levain_deshydrate':
      fermentBakerPct = 3.5;
      break;
    case 'poolish':
    case 'biga':
    case 'pate_fermentee':
      // 30% of total flour in pre-ferment + tiny boost if needed
      fermentBakerPct = 0.4;
      break;
  }

  // Note: for levain_liquide (100% hydr) or levain_dur (50% hydr), levain itself adds flour & water
  // We compute total flour directly from baker's formula denominator
  const denominator =
    100 + effectiveHydrationPct + config.saltPct + addonsBakerPct + enrichmentPct + (config.fermentType.startsWith('levain') ? fermentBakerPct * 0.45 : fermentBakerPct);

  const totalFlourG = Math.round((totalDoughTargetG * 100) / denominator);
  const waterG = Math.round((totalFlourG * effectiveHydrationPct) / 100);
  const saltG = Number(((totalFlourG * config.saltPct) / 100).toFixed(1));

  // Normalize flour blend weights to sum precisely to totalFlourG
  const blendSum = config.flours.reduce((s, f) => s + f.percentage, 0) || 100;
  let runningFlour = 0;
  const floursBreakdown = config.flours.map((item, idx) => {
    const spec = getFlourSpec(item.flourId);
    const normalizedPct = Math.round((item.percentage * 100) / blendSum);
    const weightG =
      idx === config.flours.length - 1
        ? Math.max(0, totalFlourG - runningFlour)
        : Math.round((totalFlourG * item.percentage) / blendSum);
    runningFlour += weightG;
    return {
      flourId: item.flourId,
      name: spec.name,
      weightG,
      pct: normalizedPct,
    };
  });

  const fermentWeightG =
    config.fermentType === 'levure_fraiche' ||
    config.fermentType === 'levure_seche_active' ||
    config.fermentType === 'levure_seche_instantanee' ||
    config.fermentType === 'levain_deshydrate'
      ? Number(((totalFlourG * fermentBakerPct) / 100).toFixed(1))
      : Math.round((totalFlourG * fermentBakerPct) / 100);

  let prefermentDetails: CalculatedRecipe['ingredients']['prefermentDetails'];
  if (config.fermentType === 'poolish') {
    const pfFlour = Math.round(totalFlourG * 0.3);
    prefermentDetails = {
      name: 'Poolish (100% hydratation)',
      flourG: pfFlour,
      waterG: pfFlour,
      yeastG: Number(Math.max(0.4, pfFlour * 0.0025).toFixed(1)),
      leadHours: 12,
    };
  } else if (config.fermentType === 'biga') {
    const pfFlour = Math.round(totalFlourG * 0.3);
    prefermentDetails = {
      name: 'Biga italienne (48% hydratation)',
      flourG: pfFlour,
      waterG: Math.round(pfFlour * 0.48),
      yeastG: Number(Math.max(0.6, pfFlour * 0.005).toFixed(1)),
      leadHours: 14,
    };
  } else if (config.fermentType === 'pate_fermentee') {
    const pfFlour = Math.round(totalFlourG * 0.25);
    prefermentDetails = {
      name: 'Pâte fermentée',
      flourG: pfFlour,
      waterG: Math.round(pfFlour * 0.65),
      yeastG: Number(Math.max(0.8, pfFlour * 0.008).toFixed(1)),
      leadHours: 12,
    };
  } else if (config.fermentType === 'levain_liquide' || config.fermentType === 'levain_dur') {
    prefermentDetails = {
      name: config.fermentType === 'levain_liquide' ? 'Rafraîchi du levain liquide' : 'Rafraîchi du levain dur',
      flourG: Math.round(fermentWeightG * 0.4),
      waterG: Math.round(fermentWeightG * (config.fermentType === 'levain_liquide' ? 0.4 : 0.2)),
      yeastG: 0,
      leadHours: 5,
    };
  }

  const addonsBreakdown = activeAddons.map((a) => ({
    id: a.id,
    name: a.name,
    weightG: Math.round((totalFlourG * a.defaultBakerPct) / 100),
    prepNote: a.prepNote,
  }));

  // Base temperature calculation (Température de Base)
  // T_base standard: manual = 56-58°C, robot = 54°C, sans pétrissage = 62°C
  const frictionByMethod = {
    manuel: 4,
    robot: 9,
    sans_petrissage: 1,
  }[config.kneadingMethod];

  const baseTempC = config.fermentType.startsWith('levain') ? 62 : 58;
  let idealWaterTempC = Math.round(baseTempC - (config.ambientTempC + config.flourTempC + frictionByMethod));

  if (config.waterPreset === 'froide') idealWaterTempC = Math.min(idealWaterTempC, 15);
  if (config.waterPreset === 'tiede') idealWaterTempC = Math.max(24, Math.min(30, idealWaterTempC));
  if (config.waterPreset === 'chaude') idealWaterTempC = Math.max(32, Math.min(38, idealWaterTempC));

  const clampedWaterTempC = Math.max(4, Math.min(42, idealWaterTempC));
  let waterTempAdvice = `Utilisez une eau à ${clampedWaterTempC}°C pour viser une pâte à 24°C en fin de pétrissage`;
  if (clampedWaterTempC <= 10) {
    waterTempAdvice = `Pièce chaude : utilisez une eau à ${clampedWaterTempC}°C (voire quelques glaçons) pour éviter une fermentation trop rapide`;
  } else if (clampedWaterTempC >= 32) {
    waterTempAdvice = `Pièce fraîche : utilisez une eau tiède-chaude à ${clampedWaterTempC}°C (max 38°C pour protéger les ferments)`;
  }

  // Baking time and temperature according to shape surface/volume + baking mode
  const weightScale = Math.pow(config.unitWeightG / shapeSpec.defaultWeightG, 0.28);
  let baseBakeTemp = config.baseType === 'mie' ? 190 : 240;
  let baseBakeMin = Math.round(28 * shapeSpec.surfaceVolumeFactor * weightScale);

  if (config.shape === 'baguette' || config.shape === 'ficelle') {
    baseBakeTemp = config.baseType === 'mie' ? 200 : 245;
  }

  let lidOffMinutes: number | undefined;
  if (config.bakingMode === 'four_chaleur_tournante') {
    baseBakeTemp -= 15;
  } else if (config.bakingMode === 'cocotte_prechauffee') {
    baseBakeTemp = 240;
    baseBakeMin = Math.max(32, Math.round(baseBakeMin * 1.12));
    lidOffMinutes = Math.round(baseBakeMin * 0.55);
  } else if (config.bakingMode === 'cocotte_froide') {
    baseBakeTemp = 235;
    baseBakeMin = Math.max(45, Math.round(baseBakeMin * 1.32));
    lidOffMinutes = Math.round(baseBakeMin * 0.65);
  } else if (config.bakingMode === 'air_fryer') {
    baseBakeTemp -= 20;
    baseBakeMin = Math.max(18, Math.round(baseBakeMin * 0.85));
  }

  // Build steps backwards from targetEatingTimeISO
  const parsedTarget = new Date(config.targetEatingTimeISO);
  const targetEndMs = Number.isNaN(parsedTarget.getTime())
    ? Date.now() + 16 * 3600 * 1000
    : parsedTarget.getTime();

  const coolingMin = Math.round(shapeSpec.coolingMinutes * weightScale);
  const preheatMin =
    config.bakingMode === 'cocotte_froide' || config.bakingMode === 'air_fryer'
      ? 5
      : config.bakingMode === 'cocotte_prechauffee'
      ? 40
      : 20;

  const envMultiplier =
    config.fermentationEnv === 'etuve' ? 0.75 : config.ambientTempC >= 25 ? 0.85 : config.ambientTempC <= 18 ? 1.25 : 1.0;

  const isLevain = config.fermentType === 'levain_liquide' || config.fermentType === 'levain_dur';
  const pointageBaseMin = isLevain ? 180 : Math.round(config.fermentDurationHours * 45);
  const pointageMin = Math.round(pointageBaseMin * envMultiplier);

  const appretMin =
    config.fermentationMode === '1_levee'
      ? 0
      : config.fermentationEnv === 'froid'
      ? config.coldProofHours * 60
      : Math.round((isLevain ? 120 : 60) * envMultiplier);

  const rawSteps: Array<Omit<TimelineStep, 'startTimestamp' | 'endTimestamp'>> = [];

  if (prefermentDetails) {
    rawSteps.push({
      id: 'preferment',
      title: prefermentDetails.name,
      phase: 'Préparation',
      durationMinutes: prefermentDetails.leadHours * 60,
      gestureType: 'preferment',
      instruction:
        prefermentDetails.yeastG > 0
          ? `Mélangez ${prefermentDetails.flourG} g de farine, ${prefermentDetails.waterG} g d'eau et ${prefermentDetails.yeastG} g de levure. Couvrez et laissez maturer ${prefermentDetails.leadHours}h à température ambiante`
          : `Rafraîchissez votre levain avec ${prefermentDetails.flourG} g de farine et ${prefermentDetails.waterG} g d'eau tiède (~26°C) jusqu'à ce qu'il double et bulle en dôme`,
      voiceScript: `Étape préalable : préparez ${prefermentDetails.name} avec ${prefermentDetails.flourG} grammes de farine et ${prefermentDetails.waterG} grammes d'eau.`,
      tip: 'Le pré-ferment est prêt lorsque sa surface forme de petites bulles et commence à bomber',
    });
  }

  rawSteps.push({
    id: 'autolyse',
    title: 'Frasage & Autolyse',
    phase: 'Pétrissage',
    durationMinutes: 35,
    gestureType: 'autolyse',
    instruction: `Mélangez ${totalFlourG} g de farine avec ${Math.max(0, waterG - 20)} g d'eau à ${clampedWaterTempC}°C (gardez 20 g d'eau pour le sel). Couvrez et laissez reposer 35 min`,
    voiceScript: `Mélangez ${totalFlourG} grammes de farine avec l'eau à ${clampedWaterTempC} degrés, puis laissez reposer 35 minutes pour l'autolyse.`,
    tip: 'L’autolyse hydrate l’amidon et détend le gluten sans effort mécanique',
  });

  rawSteps.push({
    id: 'petrissage',
    title: config.kneadingMethod === 'sans_petrissage' ? 'Incorporation sel & ferment' : 'Pétrissage & bassinage',
    phase: 'Pétrissage',
    durationMinutes: config.kneadingMethod === 'robot' ? 10 : config.kneadingMethod === 'manuel' ? 14 : 6,
    gestureType: 'frasage',
    instruction: `Ajoutez ${fermentWeightG} g de ${getFermentLabel(config.fermentType).toLowerCase()} puis les ${saltG} g de sel avec les 20 g d'eau restants${
      addonsBreakdown.length > 0 ? `. Incorporez les ajouts (${addonsBreakdown.map((a) => a.name).join(', ')}) en fin de pétrissage` : ''
    }`,
    voiceScript: `Ajoutez ${fermentWeightG} grammes de ferment, puis ${saltG} grammes de sel avec le reste d'eau. Pétrissez jusqu'à obtenir une pâte lisse.`,
    tip: 'La pâte doit se décoller des parois tout en restant souple et légèrement collante',
  });

  if (config.fermentationMode === '2_levees') {
    const rabatsDuration = Math.min(90, Math.round(pointageMin * 0.55));
    const restePointage = Math.max(20, pointageMin - rabatsDuration);

    rawSteps.push({
      id: 'rabats',
      title: 'Pointage & Rabats (Stretch & Fold)',
      phase: 'Fermentation',
      durationMinutes: rabatsDuration,
      gestureType: 'rabats',
      instruction: `Effectuez 3 séries de rabats espacées de ${Math.round(rabatsDuration / 3)} minutes : étirez un bord de la pâte vers le haut et repliez-le au centre sur les 4 côtés`,
      voiceScript: `Effectuez trois séries de rabats pour donner de la force à la pâte pendant ${rabatsDuration} minutes.`,
      tip: 'Humidifiez légèrement vos doigts pour que la pâte ne colle pas',
    });

    rawSteps.push({
      id: 'pointage_fin',
      title: 'Fin de pointage en masse',
      phase: 'Fermentation',
      durationMinutes: restePointage,
      gestureType: 'fermentation',
      instruction: `Laissez la pâte pousser tranquillement ${
        config.fermentationEnv === 'etuve' ? 'en étuve / four éteint lumière allumée (27°C)' : `à ${config.ambientTempC}°C`
      } jusqu’à ce qu’elle prenne +60% à +80% de volume`,
      voiceScript: `Laissez la pâte fermenter encore ${restePointage} minutes jusqu'à ce qu'elle gonfle nettement.`,
    });

    rawSteps.push({
      id: 'boulage',
      title: 'Division, Boulage & Détente',
      phase: 'Façonnage',
      durationMinutes: 20,
      gestureType: 'boulage',
      instruction: `Divisez en ${config.quantity} pâton${config.quantity > 1 ? 's' : ''} de ${config.unitWeightG} g. Boulez sans trop serrer et laissez détendre 20 min sous un torchon`,
      voiceScript: `Divisez en ${config.quantity} pâton de ${config.unitWeightG} grammes, pré-boulez et laissez détendre 20 minutes.`,
    });

    rawSteps.push({
      id: 'faconnage',
      title: `Façonnage (${shapeSpec.name})`,
      phase: 'Façonnage',
      durationMinutes: 10,
      gestureType: 'faconnage',
      instruction: `Façonnez en ${shapeSpec.name.toLowerCase()} en créant une belle tension en surface sans dégazer brutalement. Déposez en banneton fariné, sur couche ou en moule`,
      voiceScript: `Façonnez vos ${shapeSpec.name.toLowerCase()} avec une belle tension en surface, puis placez en banneton ou sur toile.`,
    });

    rawSteps.push({
      id: 'appret',
      title: config.fermentationEnv === 'froid' ? 'Apprêt au froid (4°C)' : 'Apprêt final',
      phase: 'Fermentation',
      durationMinutes: appretMin,
      gestureType: 'fermentation',
      instruction:
        config.fermentationEnv === 'froid'
          ? `Filmez ou couvrez hermétiquement et placez au réfrigérateur à 4°C pendant ${config.coldProofHours}h. Cela développe les arômes et facilite le grignage`
          : `Laissez lever ${appretMin} min. Test du doigt : la trace d’une légère pression doit revenir lentement à moitié`,
      voiceScript:
        config.fermentationEnv === 'froid'
          ? `Couvrez la pâte et placez-la au réfrigérateur à 4 degrés pendant ${config.coldProofHours} heures.`
          : `Laissez lever pendant l'apprêt final de ${appretMin} minutes.`,
    });
  } else {
    // 1 seule levée rapide
    rawSteps.push({
      id: 'faconnage_rapide',
      title: `Façonnage direct (${shapeSpec.name})`,
      phase: 'Façonnage',
      durationMinutes: 10,
      gestureType: 'faconnage',
      instruction: `Façonnez directement en ${shapeSpec.name.toLowerCase()} puis disposez pour la levée`,
      voiceScript: `Façonnez directement vos ${shapeSpec.name.toLowerCase()} avant l'unique levée.`,
    });

    rawSteps.push({
      id: 'levee_unique',
      title: 'Levée unique',
      phase: 'Fermentation',
      durationMinutes: Math.round(pointageMin * 0.75),
      gestureType: 'fermentation',
      instruction: `Laissez lever jusqu'à presque doubler de volume (${Math.round(pointageMin * 0.75)} min)`,
      voiceScript: `Laissez lever la pâte en une seule pousse pendant ${Math.round(pointageMin * 0.75)} minutes.`,
    });
  }

  rawSteps.push({
    id: 'prechauffage',
    title:
      config.bakingMode === 'cocotte_froide'
        ? 'Préparation four & grignage à froid'
        : `Préchauffage (${baseBakeTemp}°C) & Grignage`,
    phase: 'Cuisson',
    durationMinutes: preheatMin,
    gestureType: 'grignage',
    instruction:
      config.bakingMode === 'cocotte_froide'
        ? `Déposez la pâte dans la cocotte froide chemisée, grignez d'un geste vif à la lame (45°), couvrez et enfournez four froid`
        : `Préchauffez à ${baseBakeTemp}°C${
            config.bakingMode === 'cocotte_prechauffee' ? ' avec la cocotte vide à l’intérieur' : ''
          }. Juste avant d’enfourner, grignez à 45° d’un geste franc`,
    voiceScript: `Préchauffez à ${baseBakeTemp} degrés pendant ${preheatMin} minutes, puis incisez le pain d'un geste vif à 45 degrés juste avant d'enfourner.`,
  });

  const bakingNote =
    config.bakingMode === 'air_fryer'
      ? `Cuisez ${baseBakeMin} min à ${baseBakeTemp}°C. Retournez le pain à mi-cuisson (${Math.round(baseBakeMin / 2)} min) pour dorer le dessous`
      : lidOffMinutes
      ? `Enfournez à ${baseBakeTemp}°C couvercle fermé pendant ${lidOffMinutes} min, puis retirez le couvercle pour les ${baseBakeMin - lidOffMinutes} dernières minutes`
      : `Enfournez à ${baseBakeTemp}°C pendant ${baseBakeMin} min${config.steamInjection ? ' avec un coup de buée (eau chaude dans la lèchefrite au démarrage)' : ''}`;

  rawSteps.push({
    id: 'cuisson',
    title: `Cuisson (${baseBakeTemp}°C)`,
    phase: 'Cuisson',
    durationMinutes: baseBakeMin,
    gestureType: 'cuisson',
    instruction: bakingNote,
    voiceScript: bakingNote,
    tip: 'Une croûte bien caramélisée et un son creux en tapotant le dessous signent une cuisson réussie',
  });

  rawSteps.push({
    id: 'ressuyage',
    title: 'Ressuyage sur grille',
    phase: 'Ressuyage',
    durationMinutes: coolingMin,
    gestureType: 'ressuyage',
    instruction: `Laissez refroidir ${coolingMin} min sur une grille aérée avant de trancher. La mie finit de se fixer et les arômes s’équilibrent`,
    voiceScript: `Sortez le pain du four et laissez-le ressuyer sur grille pendant ${coolingMin} minutes avant de déguster.`,
  });

  // Backwards scheduling timestamps
  let cursor = targetEndMs;
  const scheduledSteps: TimelineStep[] = new Array(rawSteps.length);
  for (let i = rawSteps.length - 1; i >= 0; i--) {
    const step = rawSteps[i];
    const endTimestamp = cursor;
    const startTimestamp = cursor - step.durationMinutes * 60 * 1000;
    scheduledSteps[i] = {
      ...step,
      startTimestamp,
      endTimestamp,
    };
    cursor = startTimestamp;
  }

  const preset = BASE_TYPE_PRESETS[config.baseType];
  const coverImage = config.isComposed && config.addons.includes('graines')
    ? BREAD_IMAGES.graines
    : config.baseType === 'mie' || config.shape === 'moule'
    ? BREAD_IMAGES.mie
    : config.shape === 'baguette' || config.shape === 'ficelle'
    ? BREAD_IMAGES.baguette
    : BREAD_IMAGES.campagne;

  const title = config.isComposed && activeAddons.length > 0
    ? `${preset.label} aux ${activeAddons[0].name.split(' ')[0].toLowerCase()}`
    : preset.label;

  const shapeSummary = (() => {
    const q = config.quantity;
    const w = config.unitWeightG;
    switch (config.shape) {
      case 'boule':
        return q === 1 ? `une boule (miche de ${w} g)` : `${q} boules (miches de ${w} g)`;
      case 'baguette':
        return `${q === 3 ? 'trois' : q} baguette${q > 1 ? 's' : ''} de ${w} g`;
      case 'batard':
        return `${q === 1 ? 'un' : q} bâtard${q > 1 ? 's' : ''} de ${w} g`;
      case 'pave':
        return `${q === 1 ? 'un' : q} pavé${q > 1 ? 's' : ''} rustique${q > 1 ? 's' : ''} de ${w} g`;
      case 'ficelle':
        return `${q === 4 ? 'quatre' : q} ficelle${q > 1 ? 's' : ''} de ${w} g`;
      case 'petit_pain':
        return q === 1 ? `1 petit pain de ${w} g` : `${q === 8 ? 'huit' : q} petits pains de ${w} g`;
      case 'moule':
        return q === 1 ? `un pain moulé de ${w} g` : `${q} pains moulés de ${w} g`;
    }
  })();

  return {
    title,
    subtitle: `Recette pour ${shapeSummary} · Hydratation de ${effectiveHydrationPct} %`,
    coverImage,
    recommendedHydrationPct,
    effectiveHydrationPct,
    baseTempC,
    idealWaterTempC: clampedWaterTempC,
    waterTempAdvice,
    bakingTempC: baseBakeTemp,
    bakingMinutes: baseBakeMin,
    lidOffMinutes,
    ingredients: {
      totalDoughWeightG: totalDoughTargetG,
      totalFlourG,
      flours: floursBreakdown,
      waterG,
      saltG,
      fermentLabel: getFermentLabel(config.fermentType),
      fermentWeightG,
      prefermentDetails,
      addons: addonsBreakdown,
      oilOrButterG: config.baseType === 'mie' ? Math.round(totalFlourG * 0.08) : undefined,
      sugarG: config.baseType === 'mie' ? Math.round(totalFlourG * 0.03) : undefined,
    },
    steps: scheduledSteps,
    startTimestamp: scheduledSteps[0]?.startTimestamp ?? targetEndMs,
    endTimestamp: targetEndMs,
    totalLeadMinutes: Math.round((targetEndMs - (scheduledSteps[0]?.startTimestamp ?? targetEndMs)) / 60000),
  };
}

export function formatClockTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = new Date();
  const isSameDay =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const isTomorrow =
    d.getDate() === tomorrow.getDate() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getFullYear() === tomorrow.getFullYear();

  const dayStr = isSameDay
    ? "Aujourd'hui"
    : isTomorrow
    ? 'Demain'
    : d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

  return `${dayStr} · ${pad(d.getHours())}h${pad(d.getMinutes())}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}
