import { JSDOM } from 'jsdom';
import type { Environment } from 'vitest/environments';
import { populateGlobal } from 'vitest/environments';

/**
 * jsdom подменяет AbortController/AbortSignal своими реализациями, а сетевой стек Node
 * (undici + MSW) их не принимает. Сохраняем нативные примитивы Node до populateGlobal
 * и возвращаем их после — DOM остаёт от jsdom, сеть остаёт нативной.
 */
const PRESERVED = [
  'fetch',
  'Headers',
  'Request',
  'Response',
  'AbortController',
  'AbortSignal',
  'TextEncoder',
  'TextDecoder',
  'Blob',
  'File',
  'FormData',
  'ReadableStream',
  'ReadableStreamDefaultReader',
  'TransformStream',
  'WritableStream',
  'ByteLengthQueuingStrategy',
  'CountQueuingStrategy',
  'URL',
  'URLSearchParams',
  'structuredClone',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'queueMicrotask',
  'BroadcastChannel',
  'MessageChannel',
  'MessagePort',
  'performance',
] as const;

type GlobalsTarget = Record<string, unknown> & Record<symbol, unknown>;
type Preserved = Record<string, unknown>;

function save(target: GlobalsTarget, keys: readonly string[]): Preserved {
  const saved: Preserved = {};
  for (const key of keys) {
    if (key in target) saved[key] = target[key];
  }
  return saved;
}

function apply(target: GlobalsTarget, values: Preserved): void {
  for (const [key, value] of Object.entries(values)) {
    try {
      target[key] = value;
    } catch {
      /* свойство окна может быть только для чтения (например, performance в jsdom) */
    }
  }
}

export default {
  name: 'film-club-jsdom',
  transformMode: 'web',
  setup() {
    const globals = globalThis as unknown as GlobalsTarget;
    const saved = save(globals, PRESERVED);

    const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
      url: 'http://localhost:5173/',
      contentType: 'text/html',
      pretendToBeVisual: true,
    });

    const { keys, originals } = populateGlobal(globalThis, dom.window, { bindFunctions: true });
    const win = dom.window as unknown as GlobalsTarget;
    apply(win, saved);
    apply(globals, saved);

    return {
      teardown() {
        for (const key of keys) {
          delete globals[key as string];
        }
        originals.forEach((value, key) => {
          globals[key as string] = value;
        });
        apply(globals, saved);
        dom.window.close();
      },
    };
  },
} as Environment;