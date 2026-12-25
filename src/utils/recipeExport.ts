import { jsPDF } from 'jspdf';
import type { BakeLogEntry, RecipeFormatTemplate } from '../types/bread';
import { calculateRecipe } from './breadEngine';
import {
  buildBakerFormulaLines,
  buildConfigMetadataLines,
  RECIPE_FORMAT_TEMPLATES,
} from './configuratorFormatter';

export type ImageExportFormat = 'png' | 'jpeg' | 'webp';

export interface ResolvedRecipeDetails {
  template: RecipeFormatTemplate;
  templateLabel: string;
  configMetadata: string[];
  bakerFormula: string[];
  ingredients: string[];
  steps: string[];
  bakingTempC: number;
  bakingMinutes: number;
  waterTempC: number;
}

export function resolveRecipeDetails(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): ResolvedRecipeDetails {
  const calculated = calculateRecipe(entry.config);
  const template: RecipeFormatTemplate = templateOverride ?? entry.formatTemplate ?? 'editorial';
  const templateSpec =
    RECIPE_FORMAT_TEMPLATES.find((t) => t.id === template) ?? RECIPE_FORMAT_TEMPLATES[0];

  const configMetadata = entry.importedFromWeb
    ? [
        `Source : ${entry.sourceName || 'Recette Web'}`,
        `Hydratation : ${entry.summaryHydration} % · Poids total : ${entry.summaryWeightG} g`,
        `Cuisson : ${entry.bakingTempC ?? calculated.bakingTempC}°C pendant ${entry.bakingMinutes ?? calculated.bakingMinutes} min`,
      ]
    : buildConfigMetadataLines(entry.config, calculated);

  const bakerFormula =
    entry.importedFromWeb && entry.ingredientsList && entry.ingredientsList.length > 0
      ? entry.ingredientsList
      : buildBakerFormulaLines(entry.config, calculated);

  let ingredients: string[] = [];
  if (entry.ingredientsList && entry.ingredientsList.length > 0) {
    ingredients = entry.ingredientsList;
  } else {
    ingredients = [
      ...calculated.ingredients.flours.map(
        (f) => `${f.weightG} g de farine ${f.name} (${f.pct} %)`
      ),
      `${calculated.ingredients.waterG} g d'eau à ${calculated.idealWaterTempC}°C`,
      `${calculated.ingredients.saltG} g de sel`,
      `${calculated.ingredients.fermentWeightG} g de ${calculated.ingredients.fermentLabel}`,
      ...calculated.ingredients.addons.map((a) => `${a.weightG} g — ${a.name}`),
    ];
    if (calculated.ingredients.oilOrButterG) {
      ingredients.push(`${calculated.ingredients.oilOrButterG} g de beurre / huile`);
    }
    if (calculated.ingredients.sugarG) {
      ingredients.push(`${calculated.ingredients.sugarG} g de sucre`);
    }
  }

  let steps: string[] = [];
  if (entry.stepsList && entry.stepsList.length > 0) {
    steps = entry.stepsList;
  } else {
    steps = calculated.steps.map(
      (s) => `${s.title} (${s.durationMinutes} min) — ${s.instruction}`
    );
  }

  return {
    template,
    templateLabel: templateSpec.label,
    configMetadata,
    bakerFormula,
    ingredients,
    steps,
    bakingTempC: entry.bakingTempC ?? calculated.bakingTempC,
    bakingMinutes: entry.bakingMinutes ?? calculated.bakingMinutes,
    waterTempC: entry.waterTempC ?? calculated.idealWaterTempC,
  };
}

function slugifyFilename(title: string): string {
  const normalized = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'recette-pain';
}

function loadSafeImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderRecipeToCanvas(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): Promise<HTMLCanvasElement> {
  const details = resolveRecipeDetails(entry, templateOverride);
  const img = await loadSafeImage(entry.photoDataUrl);

  const width = 1200;
  const padX = 72;
  const contentWidth = width - padX * 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;

  mCtx.font = '700 42px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapTextLines(mCtx, entry.title, contentWidth - 40);

  mCtx.font = '400 22px "Plus Jakarta Sans", system-ui, sans-serif';
  const metaLines =
    details.template === 'editorial' || details.template === 'compact_card'
      ? details.configMetadata.flatMap((line) => wrapTextLines(mCtx, `• ${line}`, contentWidth - 56))
      : [];

  const crumbLines = wrapTextLines(mCtx, `Mie : ${entry.crumbNotes}`, contentWidth - 48);
  const crustLines = wrapTextLines(mCtx, `Croûte : ${entry.crustNotes}`, contentWidth - 48);
  const adjustLines = entry.adjustments
    ? wrapTextLines(mCtx, `À ajuster : ${entry.adjustments}`, contentWidth - 48)
    : [];

  const ingredientSource =
    details.template === 'baker_sheet'
      ? details.bakerFormula
      : details.template === 'compact_card'
      ? details.ingredients.slice(0, 8)
      : details.ingredients;

  const ingredientLines =
    details.template === 'timeline'
      ? []
      : ingredientSource.flatMap((ing) => wrapTextLines(mCtx, `• ${ing}`, contentWidth - 56));

  const stepSource =
    details.template === 'baker_sheet' || details.template === 'compact_card'
      ? []
      : details.steps;

  const stepBlocks = stepSource.map((step, i) =>
    wrapTextLines(mCtx, `${i + 1}. ${step}`, contentWidth - 56)
  );

  // Calculate dynamic canvas height
  let totalHeight = 64; // top margin
  totalHeight += 52; // brand eyebrow
  totalHeight += titleLines.length * 52 + 14;
  totalHeight += 40; // date & stars
  if (img && details.template !== 'baker_sheet') {
    totalHeight += 300 + 26;
  }
  totalHeight += 108 + 26; // metrics cards

  if (metaLines.length > 0) {
    totalHeight += 56 + metaLines.length * 32 + 28 + 26;
  }

  const notesLineCount = crumbLines.length + crustLines.length + adjustLines.length;
  totalHeight += 56 + notesLineCount * 32 + 28 + 26;

  if (ingredientLines.length > 0) {
    totalHeight += 56 + ingredientLines.length * 32 + 28 + 26;
  }

  if (stepBlocks.length > 0) {
    const stepsLineCount = stepBlocks.reduce((acc, lines) => acc + lines.length, 0);
    totalHeight += 56 + stepsLineCount * 32 + stepBlocks.length * 10 + 28 + 24;
  }

  totalHeight += 68;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.max(820, totalHeight);
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#16151A';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#9D4EDD';
  ctx.fillRect(0, 0, canvas.width, 8);

  let y = 64;

  // Eyebrow with active template name
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#9D4EDD';
  ctx.fillText(`PATAPAIN · ${details.templateLabel.toUpperCase()}`, padX, y);
  y += 44;

  // Title
  ctx.font = '700 40px "Cinzel", Georgia, serif';
  ctx.fillStyle = '#F8FAFC';
  for (const line of titleLines) {
    ctx.fillText(line, padX, y);
    y += 52;
  }
  y += 4;

  // Date & stars
  const dateLabel = new Date(entry.createdAt).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const stars =
    '★'.repeat(Math.max(0, Math.min(5, entry.rating))) +
    '☆'.repeat(Math.max(0, 5 - entry.rating));
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#a39bb5';
  ctx.fillText(dateLabel, padX, y);
  ctx.fillStyle = '#FBBF24';
  const starsWidth = ctx.measureText(stars).width;
  ctx.fillText(stars, width - padX - starsWidth, y);
  y += 36;

  // Cover photo (omitted in pure baker_sheet technical mode)
  if (img && details.template !== 'baker_sheet') {
    const imgH = 300;
    ctx.save();
    drawRoundedRect(ctx, padX, y, contentWidth, imgH, 20);
    ctx.clip();
    const scale = Math.max(contentWidth / img.width, imgH / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const drawX = padX + (contentWidth - drawW) / 2;
    const drawY = y + (imgH - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
    y += imgH + 26;
  }

  // Metrics row (3 cards)
  const gap = 20;
  const cardW = (contentWidth - gap * 2) / 3;
  const cardH = 104;
  const metrics = [
    { label: 'HYDRATATION', value: `${entry.summaryHydration} %` },
    {
      label: details.template === 'baker_sheet' ? 'EAU DE COULAGE' : 'POIDS TOTAL',
      value:
        details.template === 'baker_sheet'
          ? `${details.waterTempC}°C · ${entry.summaryWeightG} g`
          : `${entry.summaryWeightG} g`,
    },
    { label: 'CUISSON', value: `${details.bakingTempC}°C · ${details.bakingMinutes} min` },
  ];
  metrics.forEach((m, idx) => {
    const mx = padX + idx * (cardW + gap);
    drawRoundedRect(ctx, mx, y, cardW, cardH, 16);
    ctx.fillStyle = '#211F29';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#a39bb5';
    ctx.fillText(m.label, mx + 22, y + 36);

    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillStyle =
      idx === 0 || (idx === 1 && details.template === 'baker_sheet') ? '#38BDF8' : '#F8FAFC';
    ctx.fillText(m.value, mx + 22, y + 78);
  });
  y += cardH + 26;

  // Configurator parameters card
  if (metaLines.length > 0) {
    const metaHeight = 56 + metaLines.length * 32 + 24;
    drawRoundedRect(ctx, padX, y, contentWidth, metaHeight, 18);
    ctx.fillStyle = '#211F29';
    ctx.fill();
    ctx.strokeStyle = '#343041';
    ctx.stroke();

    let my = y + 42;
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#9D4EDD';
    ctx.fillText('Combinaison & paramètres', padX + 24, my);
    my += 36;

    ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#F8FAFC';
    for (const line of metaLines) {
      ctx.fillText(line, padX + 24, my);
      my += 32;
    }
    y += metaHeight + 26;
  }

  // Observations card
  const obsHeight = 56 + notesLineCount * 32 + 24;
  drawRoundedRect(ctx, padX, y, contentWidth, obsHeight, 18);
  ctx.fillStyle = '#211F29';
  ctx.fill();
  ctx.strokeStyle = '#343041';
  ctx.stroke();

  let oy = y + 42;
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#9D4EDD';
  ctx.fillText('Observations & notes boulangères', padX + 24, oy);
  oy += 36;

  ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#a39bb5';
  for (const line of crumbLines) {
    ctx.fillText(line, padX + 24, oy);
    oy += 32;
  }
  for (const line of crustLines) {
    ctx.fillText(line, padX + 24, oy);
    oy += 32;
  }
  if (adjustLines.length > 0) {
    ctx.fillStyle = '#9D4EDD';
    for (const line of adjustLines) {
      ctx.fillText(line, padX + 24, oy);
      oy += 32;
    }
  }
  y += obsHeight + 26;

  // Ingredients / Baker's formula card
  if (ingredientLines.length > 0) {
    const ingHeight = 56 + ingredientLines.length * 32 + 24;
    drawRoundedRect(ctx, padX, y, contentWidth, ingHeight, 18);
    ctx.fillStyle = '#211F29';
    ctx.fill();
    ctx.strokeStyle = '#343041';
    ctx.stroke();

    let iy = y + 42;
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#9D4EDD';
    ctx.fillText(
      details.template === 'baker_sheet'
        ? 'Feuille de pesée & pourcentages boulangers'
        : 'Ingrédients',
      padX + 24,
      iy
    );
    iy += 36;

    ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#F8FAFC';
    for (const line of ingredientLines) {
      ctx.fillText(line, padX + 24, iy);
      iy += 32;
    }
    y += ingHeight + 26;
  }

  // Steps card
  if (stepBlocks.length > 0) {
    const stepsLineCount = stepBlocks.reduce((acc, lines) => acc + lines.length, 0);
    const stepsHeight = 56 + stepsLineCount * 32 + stepBlocks.length * 10 + 24;
    drawRoundedRect(ctx, padX, y, contentWidth, stepsHeight, 18);
    ctx.fillStyle = '#211F29';
    ctx.fill();
    ctx.strokeStyle = '#343041';
    ctx.stroke();

    let sy = y + 42;
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#9D4EDD';
    ctx.fillText('Étapes de préparation', padX + 24, sy);
    sy += 36;

    ctx.font = '400 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#a39bb5';
    for (const block of stepBlocks) {
      for (const line of block) {
        ctx.fillText(line, padX + 24, sy);
        sy += 32;
      }
      sy += 10;
    }
    y += stepsHeight + 22;
  }

  // Footer
  ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#a39bb5';
  const footerText = entry.sourceUrl
    ? `Source : ${entry.sourceName || 'Web'} — ${entry.sourceUrl}`
    : `Fiche générée avec Patapain (${details.templateLabel})`;
  ctx.fillText(footerText.slice(0, 105), padX, y + 16);

  return canvas;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportRecipeImage(
  entry: BakeLogEntry,
  format: ImageExportFormat,
  templateOverride?: RecipeFormatTemplate
): Promise<void> {
  const canvas = await renderRecipeToCanvas(entry, templateOverride);
  const mimeMap: Record<ImageExportFormat, string> = {
    png: 'image/png',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
  };
  const extMap: Record<ImageExportFormat, string> = {
    png: 'png',
    jpeg: 'jpg',
    webp: 'webp',
  };

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Impossible de générer le fichier image.'));
      },
      mimeMap[format],
      0.93
    );
  });

  triggerBlobDownload(blob, `patapain-${slugifyFilename(entry.title)}.${extMap[format]}`);
}

export function exportRecipePdf(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate,
  options?: { autoPrint?: boolean }
): void {
  const details = resolveRecipeDetails(entry, templateOverride);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxW = pageW - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 18) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFillColor(138, 180, 248);
  doc.rect(0, 0, pageW, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(72, 118, 190);
  doc.text(`PATAPAIN · ${details.templateLabel.toUpperCase()}`, margin, y);
  y += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(20, 24, 32);
  const titleLines = doc.splitTextToSize(entry.title, maxW) as string[];
  doc.text(titleLines, margin, y);
  y += titleLines.length * 7.5 + 2;

  const dateLabel = new Date(entry.createdAt).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 110, 125);
  doc.text(`${dateLabel}   ·   Note : ${entry.rating}/5`, margin, y);
  y += 8;

  doc.setFillColor(244, 246, 250);
  doc.setDrawColor(220, 226, 236);
  doc.roundedRect(margin, y, maxW, 16, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(25, 32, 44);
  doc.text(`Hydratation : ${entry.summaryHydration} %`, margin + 5, y + 10);
  doc.text(`Poids : ${entry.summaryWeightG} g (Eau ${details.waterTempC}°C)`, margin + 55, y + 10);
  doc.text(`Cuisson : ${details.bakingTempC}°C (${details.bakingMinutes} min)`, margin + 122, y + 10);
  y += 23;

  // Configurator parameters when editorial or compact
  if (
    details.configMetadata.length > 0 &&
    (details.template === 'editorial' || details.template === 'compact_card')
  ) {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(35, 75, 140);
    doc.text('Combinaison & paramètres du configurateur', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 35, 45);
    for (const meta of details.configMetadata) {
      const wrapped = doc.splitTextToSize(`• ${meta}`, maxW - 3) as string[];
      ensureSpace(wrapped.length * 5.1 + 1);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 5.1 + 1;
    }
    y += 4;
  }

  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(35, 75, 140);
  doc.text('Observations & notes boulangères', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(40, 46, 58);
  const obsLines = [
    ...(doc.splitTextToSize(`Mie : ${entry.crumbNotes}`, maxW) as string[]),
    ...(doc.splitTextToSize(`Croûte : ${entry.crustNotes}`, maxW) as string[]),
    ...(entry.adjustments
      ? (doc.splitTextToSize(`À ajuster : ${entry.adjustments}`, maxW) as string[])
      : []),
  ];
  for (const line of obsLines) {
    ensureSpace(6);
    doc.text(line, margin, y);
    y += 5.2;
  }
  y += 5;

  const ingList =
    details.template === 'baker_sheet'
      ? details.bakerFormula
      : details.template === 'timeline'
      ? []
      : details.ingredients;

  if (ingList.length > 0) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(35, 75, 140);
    doc.text(
      details.template === 'baker_sheet'
        ? 'Feuille de pesée & pourcentages boulangers'
        : 'Ingrédients',
      margin,
      y
    );
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 35, 45);
    for (const ing of ingList) {
      const wrapped = doc.splitTextToSize(`• ${ing}`, maxW - 3) as string[];
      ensureSpace(wrapped.length * 5.2 + 1);
      doc.text(wrapped, margin + 2, y);
      y += wrapped.length * 5.2 + 1;
    }
    y += 5;
  }

  const stepList =
    details.template === 'baker_sheet' || details.template === 'compact_card'
      ? []
      : details.steps;

  if (stepList.length > 0) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(35, 75, 140);
    doc.text('Étapes de préparation', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 35, 45);
    stepList.forEach((step, idx) => {
      const wrapped = doc.splitTextToSize(`${idx + 1}. ${step}`, maxW - 2) as string[];
      ensureSpace(wrapped.length * 5.2 + 2);
      doc.text(wrapped, margin + 1, y);
      y += wrapped.length * 5.2 + 2.2;
    });
  }

  if (entry.sourceUrl || entry.sourceName) {
    ensureSpace(12);
    y += 4;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 110, 125);
    const sourceLine = doc.splitTextToSize(
      `Source : ${entry.sourceName || 'Web'} — ${entry.sourceUrl || ''}`,
      maxW
    ) as string[];
    doc.text(sourceLine, margin, y);
  }

  if (options?.autoPrint) {
    doc.autoPrint();
  }

  doc.save(
    `patapain-${slugifyFilename(entry.title)}${options?.autoPrint ? '-impression' : ''}.pdf`
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableHtmlString(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): string {
  const details = resolveRecipeDetails(entry, templateOverride);
  const dateLabel = new Date(entry.createdAt).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const ingList =
    details.template === 'baker_sheet'
      ? details.bakerFormula
      : details.template === 'timeline'
      ? []
      : details.ingredients;
  const stepList =
    details.template === 'baker_sheet' || details.template === 'compact_card'
      ? []
      : details.steps;

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(entry.title)} — Patapain</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: system-ui, -apple-system, sans-serif; color: #111827; max-width: 780px; margin: 0 auto; padding: 24px; line-height: 1.5; }
    header { border-bottom: 2px solid #111827; padding-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .eyebrow { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #6b7280; margin: 0; }
    h1 { font-size: 24px; margin: 4px 0 0; }
    h2 { font-size: 16px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; margin-top: 22px; }
    .meta { text-align: right; font-size: 12px; color: #4b5563; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 18px; }
    .box { border: 1px solid #d1d5db; border-radius: 8px; padding: 10px 12px; }
    .box .lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #6b7280; margin: 0; }
    .box .val { font-size: 16px; font-weight: 700; margin: 2px 0 0; }
    .notes { border: 1px solid #d1d5db; border-radius: 8px; padding: 12px 14px; margin-top: 16px; font-size: 13px; }
    .notes p { margin: 4px 0; }
    ul, ol { padding-left: 20px; font-size: 13px; }
    li { margin-bottom: 6px; }
    footer { margin-top: 20px; padding-top: 10px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #6b7280; }
    .print-bar { margin-bottom: 16px; text-align: right; }
    .print-bar button { padding: 8px 14px; background: #111827; color: #fff; border: 0; border-radius: 6px; font-weight: 600; cursor: pointer; }
    @media print { .print-bar { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar"><button onclick="window.print()">Imprimer cette fiche</button></div>
  <header>
    <div>
      <p class="eyebrow">Patapain · ${escapeHtml(details.templateLabel)}</p>
      <h1>${escapeHtml(entry.title)}</h1>
    </div>
    <div class="meta">
      <div>${escapeHtml(dateLabel)}</div>
      <div><strong>Note : ${entry.rating} / 5</strong></div>
    </div>
  </header>
  <div class="grid">
    <div class="box"><p class="lbl">Hydratation</p><p class="val">${entry.summaryHydration} %</p></div>
    <div class="box"><p class="lbl">Poids &amp; Eau</p><p class="val">${entry.summaryWeightG} g · ${details.waterTempC}°C</p></div>
    <div class="box"><p class="lbl">Cuisson</p><p class="val">${details.bakingTempC}°C · ${details.bakingMinutes} min</p></div>
  </div>
  ${
    (details.template === 'editorial' || details.template === 'compact_card') &&
    details.configMetadata.length > 0
      ? `<div class="notes"><p class="lbl" style="margin-bottom:6px">Paramètres de la combinaison</p>${details.configMetadata
          .map((line) => `<p>• ${escapeHtml(line)}</p>`)
          .join('')}</div>`
      : ''
  }
  <div class="notes">
    <p><strong>Mie :</strong> ${escapeHtml(entry.crumbNotes)}</p>
    <p><strong>Croûte :</strong> ${escapeHtml(entry.crustNotes)}</p>
    ${entry.adjustments ? `<p><strong>À ajuster :</strong> ${escapeHtml(entry.adjustments)}</p>` : ''}
  </div>
  ${
    ingList.length > 0
      ? `<h2>${
          details.template === 'baker_sheet'
            ? 'Feuille de pesée &amp; pourcentages boulangers'
            : 'Ingrédients'
        }</h2><ul>${ingList.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
      : ''
  }
  ${
    stepList.length > 0
      ? `<h2>Étapes de préparation</h2><ol>${stepList
          .map((step) => `<li>${escapeHtml(step)}</li>`)
          .join('')}</ol>`
      : ''
  }
  ${
    entry.sourceUrl
      ? `<footer>Source : ${escapeHtml(entry.sourceName || 'Web')} — ${escapeHtml(entry.sourceUrl)}</footer>`
      : '<footer>Fiche générée avec Patapain — Guide de Panification</footer>'
  }
  <script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 180); });</script>
</body>
</html>`;
}

export function createPrintableHtmlBlobUrl(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): string {
  const html = buildPrintableHtmlString(entry, templateOverride);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  return URL.createObjectURL(blob);
}

export function exportPrintableHtml(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): void {
  const html = buildPrintableHtmlString(entry, templateOverride);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, `patapain-${slugifyFilename(entry.title)}-impression.html`);
}

export function formatRecipeAsText(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): string {
  const details = resolveRecipeDetails(entry, templateOverride);
  const parts = [
    `🥖 ${entry.title} (${details.templateLabel})`,
    `Hydratation : ${entry.summaryHydration}% | Poids total : ${entry.summaryWeightG} g | Eau : ${details.waterTempC}°C | Cuisson : ${details.bakingTempC}°C (${details.bakingMinutes} min)`,
    '',
  ];

  if (details.template === 'editorial' || details.template === 'compact_card') {
    parts.push('Combinaison :', ...details.configMetadata.map((m) => `• ${m}`), '');
  }

  parts.push(`Mie : ${entry.crumbNotes}`, `Croûte : ${entry.crustNotes}`);
  if (entry.adjustments) {
    parts.push(`À ajuster : ${entry.adjustments}`);
  }

  const ingList =
    details.template === 'baker_sheet'
      ? details.bakerFormula
      : details.template === 'timeline'
      ? []
      : details.ingredients;

  if (ingList.length > 0) {
    parts.push(
      '',
      details.template === 'baker_sheet' ? 'Feuille de pesée (% boulangers) :' : 'Ingrédients :',
      ...ingList.map((i) => `- ${i}`)
    );
  }

  if (details.template !== 'baker_sheet' && details.template !== 'compact_card' && details.steps.length > 0) {
    parts.push('', 'Étapes :', ...details.steps.map((s, idx) => `${idx + 1}. ${s}`));
  }

  if (entry.sourceUrl) {
    parts.push('', `Source : ${entry.sourceName ? `${entry.sourceName} — ` : ''}${entry.sourceUrl}`);
  }

  return parts.join('\n');
}

export async function copyRecipeText(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): Promise<boolean> {
  const text = formatRecipeAsText(entry, templateOverride);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  textarea.remove();
  return ok;
}

export async function shareRecipeNative(
  entry: BakeLogEntry,
  includeImageFile = false,
  templateOverride?: RecipeFormatTemplate
): Promise<'shared' | 'unsupported' | 'cancelled' | 'error'> {
  if (typeof navigator === 'undefined' || !navigator.share) {
    return 'unsupported';
  }

  const text = formatRecipeAsText(entry, templateOverride);

  try {
    if (includeImageFile) {
      const canvas = await renderRecipeToCanvas(entry, templateOverride);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (blob) {
        const file = new File([blob], `patapain-${slugifyFilename(entry.title)}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: entry.title,
            text: `${entry.title} (${entry.summaryHydration}% hydratation, ${entry.summaryWeightG} g)`,
            files: [file],
          });
          return 'shared';
        }
      }
    }

    await navigator.share({
      title: entry.title,
      text,
      url: entry.sourceUrl || window.location.href,
    });
    return 'shared';
  } catch (error) {
    const err = error as { name?: string };
    if (err?.name === 'AbortError') return 'cancelled';
    return 'error';
  }
}

export function getMailtoShareUrl(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): string {
  const subject = encodeURIComponent(`Recette Patapain : ${entry.title}`);
  const body = encodeURIComponent(formatRecipeAsText(entry, templateOverride));
  return `mailto:?subject=${subject}&body=${body}`;
}

export function getWhatsAppShareUrl(
  entry: BakeLogEntry,
  templateOverride?: RecipeFormatTemplate
): string {
  const text = encodeURIComponent(formatRecipeAsText(entry, templateOverride));
  return `https://wa.me/?text=${text}`;
}
