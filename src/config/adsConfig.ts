export type AdSlotName = 'workspaceBottom' | 'homeBetweenSections' | 'toolGuideTop';

export type AdSlotFormat = 'horizontal' | 'rectangle' | 'auto' | 'fluid';

export interface AdsConfig {
  /** Master switch — keep false until Google AdSense approval and slot IDs are configured. */
  ADS_ENABLED: boolean;
  /** AdSense publisher ID, e.g. "ca-pub-XXXXXXXXXXXXXXXX". */
  PUBLISHER_ID: string;
  /** Ad unit slot IDs mapped by placement name. */
  SLOTS: Record<AdSlotName, string>;
}

/**
 * Central AdSense configuration (Disabled by Default).
 * While ADS_ENABLED is false or PUBLISHER_ID is empty:
 *  - Zero external Google AdSense scripts are loaded.
 *  - Zero empty ad containers or reserved spacing are rendered (Zero CLS).
 */
export const ADS_CONFIG: AdsConfig = {
  ADS_ENABLED: false,
  PUBLISHER_ID: '',
  SLOTS: {
    workspaceBottom: '',
    homeBetweenSections: '',
    toolGuideTop: '',
  },
};

/**
 * Tools where ads are intentionally suppressed to protect focus during
 * AI generation and intensive multi-file batch processing.
 */
export const AD_EXCLUDED_TOOL_IDS: ReadonlySet<string> = new Set([
  'ai-image-generator',
  'batch-images',
]);

export function isAdExcludedTool(toolId: string | undefined): boolean {
  if (!toolId) return false;
  return AD_EXCLUDED_TOOL_IDS.has(toolId);
}

/** True only when the master flag is enabled AND a publisher ID is provided. */
export function isAdsActive(): boolean {
  return ADS_CONFIG.ADS_ENABLED === true && ADS_CONFIG.PUBLISHER_ID.trim().length > 0;
}

/** True only when ads are active AND the specific slot ID is configured. */
export function isAdSlotReady(slotName: AdSlotName): boolean {
  return isAdsActive() && ADS_CONFIG.SLOTS[slotName].trim().length > 0;
}

const ADSENSE_SCRIPT_ID = 'google-adsense-script';

/**
 * Lazily injects the Google AdSense script once.
 * Strictly a no-op when ADS_ENABLED is false or PUBLISHER_ID is empty.
 */
export function loadAdSenseScriptOnce(): void {
  if (typeof document === 'undefined' || !isAdsActive()) return;
  if (document.getElementById(ADSENSE_SCRIPT_ID)) return;

  const publisherId = encodeURIComponent(ADS_CONFIG.PUBLISHER_ID.trim());
  const script = document.createElement('script');
  script.id = ADSENSE_SCRIPT_ID;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`;
  document.head.appendChild(script);
}
