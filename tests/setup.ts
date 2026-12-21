import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { createMemoryStore, type KeyValueStore } from '../src/lib/storage';
import { resetDb } from './mocks/db';
import { server } from './mocks/server';

function install(target: Record<string, unknown>, store: KeyValueStore): void {
  try {
    Object.defineProperty(target, 'localStorage', {
      value: store,
      configurable: true,
      writable: true,
    });
    return;
  } catch {
    /* свойство может быть нередактируемым — пробуем обычное присваивание */
  }
  try {
    target.localStorage = store;
  } catch {
    /* приложение продолжит работать через хранилище в памяти */
  }
}

function installStorage(): void {
  const store = createMemoryStore();
  if (typeof window !== 'undefined') install(window as unknown as Record<string, unknown>, store);
  if (typeof globalThis !== 'undefined' && globalThis !== (window as unknown)) {
    install(globalThis as unknown as Record<string, unknown>, store);
  }
}

function installObjectUrl(): void {
  if (typeof URL.createObjectURL !== 'function') {
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => 'blob:film-club'),
      configurable: true,
      writable: true,
    });
  }
  if (typeof URL.revokeObjectURL !== 'function') {
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
      writable: true,
    });
  }
}

installStorage();
installObjectUrl();

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

beforeEach(() => {
  installStorage();
  installObjectUrl();
  resetDb();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});