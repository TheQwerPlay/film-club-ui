const MONTH_SHORT = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const DAY_LONG = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

/** Сервер отдаёт UTC без суффикса Z — дописываем, иначе дата уедет в локальную зону. */
export function parseServerDate(value: string): Date {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value);
  return new Date(hasZone ? value : `${value}Z`);
}

export function formatDateTime(value: string): string {
  const date = parseServerDate(value);
  return Number.isNaN(date.getTime()) ? '—' : MONTH_SHORT.format(date);
}

export function formatDay(value: string): string {
  const date = parseServerDate(value);
  return Number.isNaN(date.getTime()) ? '—' : DAY_LONG.format(date);
}

export function plural(count: number, forms: [string, string, string]): string {
  const n = Math.abs(count) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function votesWord(count: number): string {
  return `${count} ${plural(count, ['голос', 'голоса', 'голосов'])}`;
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} мин`;
  return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
}

export interface Countdown {
  text: string;
  expired: boolean;
  urgent: boolean;
}

export function timeLeft(value: string, now: number = Date.now()): Countdown {
  const target = parseServerDate(value).getTime();
  if (Number.isNaN(target)) return { text: '—', expired: false, urgent: false };
  const diff = target - now;
  if (diff <= 0) return { text: 'срок истёк', expired: true, urgent: false };

  const minutes = Math.floor(diff / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;

  if (days > 0) return { text: `${days} д ${hours} ч`, expired: false, urgent: false };
  if (hours > 0) return { text: `${hours} ч ${mins} мин`, expired: false, urgent: hours < 3 };
  return { text: `${mins} мин`, expired: false, urgent: true };
}

const pad = (value: number): string => String(value).padStart(2, '0');

export function toInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function fromInputValue(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Некорректная дата');
  return date.toISOString();
}

export function initials(title: string): string {
  const words = title.replace(/[«»"']/g, '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '??';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function hueFromString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) % 100000;
  return hash % 360;
}

export const CHART_HUES = [
  '#ffb020',
  '#22d3ee',
  '#ff2d95',
  '#b6ff3d',
  '#a78bfa',
  '#ff7a45',
  '#4ade80',
  '#f472b6',
];

export function chartColor(index: number): string {
  return CHART_HUES[index % CHART_HUES.length];
}