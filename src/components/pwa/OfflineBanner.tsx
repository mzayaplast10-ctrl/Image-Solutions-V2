import { WifiOff } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.ts';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const { t } = useApp();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
    >
      <div className="pointer-events-auto flex max-w-2xl items-center gap-2.5 rounded-xl border border-amber-500/35 bg-[var(--bg-surface)]/95 px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] shadow-lg backdrop-blur-md">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="leading-relaxed">
          {t(
            'أنت تعمل الآن في وضع عدم الاتصال — جميع الأدوات المحلية متاحة وتعمل بكفاءة',
            'You are now working offline — all local tools are available and running smoothly'
          )}
        </span>
      </div>
    </div>
  );
}
