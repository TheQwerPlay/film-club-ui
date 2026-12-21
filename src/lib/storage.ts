import type { MeetingStatus } from './types';

export const STORAGE_KEYS = {
  serverUrl: 'filmclub.serverUrl',
  memberId: 'filmclub.ui.memberId',
  view: 'filmclub.ui.view',
  votes: 'filmclub.ui.votes',
} as const;

export const DEFAULT_SERVER_URL = 'http://localhost:8000';
export const DEFAULT_VOTES_LIMIT = 3;

export interface ViewPrefs {
  status: MeetingStatus | 'all';
  sort: 'created' | 'scheduled' | 'deadline' | 'title';
  nominationSort: 'votes' | 'title' | 'year' | 'duration';
}

export const DEFAULT_VIEW: ViewPrefs = {
  status: 'all',
  sort: 'created',
  nominationSort: 'votes',
};

export type VotesLedger = Record<string, number[]>;

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

/** Хранилище в памяти: приватный режим, отключённые cookie, тестовое окружение. */
export function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
    clear: () => {
      map.clear();
    },
  };
}

let fallback: KeyValueStore | null = null;

/** Реальный localStorage браузера, а при его недоступности — память. */
export function storageBackend(): KeyValueStore {
  try {
    const candidate = typeof window === 'undefined' ? undefined : window.localStorage;
    if (
      candidate &&
      typeof candidate.getItem === 'function' &&
      typeof candidate.setItem === 'function' &&
      typeof candidate.removeItem === 'function'
    ) {
      return candidate;
    }
  } catch {
    /* доступ к localStorage может бросать SecurityError */
  }
  fallback ??= createMemoryStore();
  return fallback;
}

function read(key: string): string | null {
  try {
    return storageBackend().getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    storageBackend().setItem(key, value);
  } catch {
    /* переполнение квоты — работаем без сохранения */
  }
}

function remove(key: string): void {
  try {
    storageBackend().removeItem(key);
  } catch {
    /* noop */
  }
}

function readJson<T>(key: string, defaultValue: T, guard: (value: unknown) => value is T): T {
  const raw = read(key);
  if (!raw) return defaultValue;
  try {
    const parsed: unknown = JSON.parse(raw);
    return guard(parsed) ? parsed : defaultValue;
  } catch {
    return defaultValue;
  }
}

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
const HOST_PORT = /^[^:/?#\s]+:\d+(?:[/?#]|$)/;

/** Приводит пользовательский ввод к базовому адресу: `localhost:8000` → `http://localhost:8000`. */
export function normalizeServerUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Введите адрес сервера, например localhost:8000');
  if (/\s/.test(trimmed)) throw new Error('Адрес не должен содержать пробелы');

  const scheme = SCHEME.exec(trimmed);
  const looksLikeHostPort = HOST_PORT.test(trimmed);

  let withScheme: string;
  if (scheme && !looksLikeHostPort) {
    const name = scheme[1].toLowerCase();
    if (name !== 'http' && name !== 'https') {
      throw new Error('Поддерживаются только http:// и https://');
    }
    withScheme = trimmed;
  } else {
    withScheme = `http://${trimmed}`;
  }

  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new Error('Не похоже на адрес. Пример: http://localhost:8000');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Поддерживаются только http:// и https://');
  }
  if (!url.hostname) throw new Error('Не указано имя хоста');

  const path = url.pathname.replace(/\/+$/, '');
  return `${url.origin}${path}`;
}

export function isLoopback(url: string): boolean {
  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function readServerUrl(): string {
  const stored = read(STORAGE_KEYS.serverUrl);
  if (!stored) return DEFAULT_SERVER_URL;
  try {
    return normalizeServerUrl(stored);
  } catch {
    return DEFAULT_SERVER_URL;
  }
}

export function writeServerUrl(url: string): void {
  write(STORAGE_KEYS.serverUrl, url);
}

export function readMemberId(): number | null {
  const raw = read(STORAGE_KEYS.memberId);
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function writeMemberId(id: number | null): void {
  if (id === null) remove(STORAGE_KEYS.memberId);
  else write(STORAGE_KEYS.memberId, String(id));
}

function isView(value: unknown): value is ViewPrefs {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    ['all', 'draft', 'open', 'closed', 'cancelled'].includes(String(v.status)) &&
    ['created', 'scheduled', 'deadline', 'title'].includes(String(v.sort)) &&
    ['votes', 'title', 'year', 'duration'].includes(String(v.nominationSort))
  );
}

export function readView(): ViewPrefs {
  return readJson(STORAGE_KEYS.view, DEFAULT_VIEW, isView);
}

export function writeView(view: ViewPrefs): void {
  write(STORAGE_KEYS.view, JSON.stringify(view));
}

export function ledgerKey(meetingId: number, memberId: number): string {
  return `${meetingId}:${memberId}`;
}

function isLedger(value: unknown): value is VotesLedger {
  if (typeof value !== 'object' || value === null) return false;
  return Object.entries(value as Record<string, unknown>).every(
    ([key, ids]) =>
      /^\d+:\d+$/.test(key) &&
      Array.isArray(ids) &&
      ids.every((id) => Number.isInteger(id) && (id as number) > 0),
  );
}

/** Журнал собственных голосов: сервер не отдаёт, кто за что голосовал. */
export function readLedger(): VotesLedger {
  return readJson(STORAGE_KEYS.votes, {}, isLedger);
}

export function writeLedger(ledger: VotesLedger): void {
  write(STORAGE_KEYS.votes, JSON.stringify(ledger));
}