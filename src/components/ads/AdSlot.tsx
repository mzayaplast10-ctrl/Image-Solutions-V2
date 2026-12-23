import { useEffect, useRef } from 'react';
import {
  ADS_CONFIG,
  isAdSlotReady,
  loadAdSenseScriptOnce,
  type AdSlotFormat,
  type AdSlotName,
} from '../../config/adsConfig.ts';
import { useApp } from '../../context/AppContext.tsx';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSlotProps {
  slotName: AdSlotName;
  format?: AdSlotFormat;
  className?: string;
}

const FORMAT_MIN_HEIGHT: Record<AdSlotFormat, string> = {
  horizontal: 'min-h-[90px] sm:min-h-[100px]',
  rectangle: 'min-h-[250px]',
  auto: 'min-h-[100px] sm:min-h-[120px]',
  fluid: 'min-h-[120px]',
};

const ADSENSE_FORMAT_ATTR: Record<AdSlotFormat, string> = {
  horizontal: 'horizontal',
  rectangle: 'rectangle',
  auto: 'auto',
  fluid: 'fluid',
};

/**
 * Smart, CLS-safe Google AdSense slot.
 * Renders absolutely nothing (null) when ADS_ENABLED is false,
 * PUBLISHER_ID is empty, or the requested slot ID is not set.
 */
export function AdSlot({ slotName, format = 'auto', className = '' }: AdSlotProps) {
  const { ui } = useApp();
  const pushedRef = useRef(false);
  const ready = isAdSlotReady(slotName);

  useEffect(() => {
    if (!ready || pushedRef.current || typeof window === 'undefined') return;
    loadAdSenseScriptOnce();
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // AdSense script blocked or unavailable — fail silently without disturbing UX.
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  const slotId = ADS_CONFIG.SLOTS[slotName].trim();
  const publisherId = ADS_CONFIG.PUBLISHER_ID.trim();

  return (
    <aside
      aria-label={ui.advertisementLabel}
      data-ad-slot-name={slotName}
      className={`print:hidden mx-auto w-full ${className}`}
    >
      <div className="mb-1.5 text-center text-[10px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
        {ui.advertisementLabel}
      </div>
      <div
        className={`flex w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)]/70 bg-[var(--bg-surface)]/50 ${FORMAT_MIN_HEIGHT[format]}`}
      >
        <ins
          className="adsbygoogle block w-full"
          data-ad-client={publisherId}
          data-ad-slot={slotId}
          data-ad-format={ADSENSE_FORMAT_ATTR[format]}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
