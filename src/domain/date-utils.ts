export function getTodayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  const diffMs = to.getTime() - from.getTime();
  return Math.floor(diffMs / (24 * 60 * 60 * 1000));
}

export function addDays(iso: string, deltaDays: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + deltaDays);
  return getTodayIso(d);
}

export function formatShortRelativeDate(iso: string | null, todayIso: string): string {
  if (!iso) return '从未记录';
  const diff = daysBetween(iso, todayIso);
  if (diff === 0) return '今日';
  if (diff === 1) return '昨日';
  if (diff === -1) return '明日';
  if (diff > 1) return `${diff} 天前`;
  return `${Math.abs(diff)} 天后`;
}
