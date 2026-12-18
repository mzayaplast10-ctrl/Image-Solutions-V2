export function computeComparePercentFromPointer(
  clientX: number,
  rectLeft: number,
  rectWidth: number
): number {
  if (!Number.isFinite(rectWidth) || rectWidth <= 0) return 50;
  const raw = ((clientX - rectLeft) / rectWidth) * 100;
  return Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
}
