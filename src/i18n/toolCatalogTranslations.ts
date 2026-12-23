import type { Language, ToolDefinition } from '../types/tools.ts';
import {
  CATEGORY_TRANSLATIONS,
  TOOL_STATUS_LABELS,
  type NonArEnLang,
} from './toolCatalogCategories.ts';
import { TOOL_CATALOG_ES_FR_DE_PT } from './toolCatalogEsFrDePt.ts';
import { TOOL_CATALOG_RU_TR_HI } from './toolCatalogRuTrHi.ts';
import { TOOL_CATALOG_ZH_JA_KO } from './toolCatalogZhJaKo.ts';
import { TOOL_CATALOG_IT_BN_ID } from './toolCatalogItBnId.ts';

export { TOOL_STATUS_LABELS } from './toolCatalogCategories.ts';

const ALL_NON_AR_EN_TOOLS: Record<NonArEnLang, Record<string, [string, string]>> = {
  ...TOOL_CATALOG_ES_FR_DE_PT,
  ...TOOL_CATALOG_RU_TR_HI,
  ...TOOL_CATALOG_ZH_JA_KO,
  ...TOOL_CATALOG_IT_BN_ID,
};

export function getLocalizedCategory(
  categoryAr: string,
  categoryEn: string,
  lang: Language
): string {
  if (lang === 'ar') return categoryAr;
  if (lang === 'en') return categoryEn;
  return CATEGORY_TRANSLATIONS[lang]?.[categoryEn] ?? categoryEn;
}

export function getLocalizedTool(tool: ToolDefinition, lang: Language) {
  const statusLabels = TOOL_STATUS_LABELS[lang];
  const isAvailable = tool.status === 'available';
  const engineLabel =
    tool.engineLocation === 'server'
      ? statusLabels.serverEngine
      : statusLabels.localEngine;

  if (lang === 'ar') {
    return {
      name: tool.nameAr,
      shortDesc: tool.shortDescAr,
      category: tool.categoryAr,
      statusLabel: isAvailable ? statusLabels.active : statusLabels.comingSoon,
      engineLabel,
    };
  }

  if (lang === 'en') {
    return {
      name: tool.nameEn,
      shortDesc: tool.shortDescEn,
      category: tool.categoryEn,
      statusLabel: isAvailable ? statusLabels.active : statusLabels.comingSoon,
      engineLabel,
    };
  }

  const pair = ALL_NON_AR_EN_TOOLS[lang]?.[tool.id];
  return {
    name: pair?.[0] ?? tool.nameEn,
    shortDesc: pair?.[1] ?? tool.shortDescEn,
    category: getLocalizedCategory(tool.categoryAr, tool.categoryEn, lang),
    statusLabel: isAvailable ? statusLabels.active : statusLabels.comingSoon,
    engineLabel,
  };
}
