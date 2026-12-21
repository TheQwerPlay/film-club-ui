import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SERVER_URL,
  DEFAULT_VIEW,
  STORAGE_KEYS,
  ledgerKey,
  normalizeServerUrl,
  readLedger,
  readMemberId,
  readServerUrl,
  readView,
  storageBackend,
  writeLedger,
  writeMemberId,
  writeServerUrl,
  writeView,
} from '../src/lib/storage';

describe('normalizeServerUrl', () => {
  it('дописывает схему к localhost:port', () => {
    expect(normalizeServerUrl('localhost:8000')).toBe('http://localhost:8000');
  });

  it('убирает завершающие слэши и пробелы', () => {
    expect(normalizeServerUrl('  https://club.example/api/  ')).toBe('https://club.example/api');
  });

  it('сохраняет https и порт', () => {
    expect(normalizeServerUrl('https://club.example:8443')).toBe('https://club.example:8443');
  });

  it('отклоняет пустую строку', () => {
    expect(() => normalizeServerUrl('   ')).toThrow(/Введите адрес/);
  });

  it('отклоняет посторонние схемы', () => {
    expect(() => normalizeServerUrl('ftp://club.example')).toThrow(/http/);
  });

  it('отклоняет пробелы внутри адреса', () => {
    expect(() => normalizeServerUrl('local host:8000')).toThrow(/пробелы/);
  });
});

describe('localStorage', () => {
  it('возвращает адрес по умолчанию, если ничего не сохранено', () => {
    expect(readServerUrl()).toBe(DEFAULT_SERVER_URL);
  });

  it('сохраняет и читает адрес', () => {
    writeServerUrl('http://127.0.0.1:9000');
    expect(readServerUrl()).toBe('http://127.0.0.1:9000');
    expect(storageBackend().getItem(STORAGE_KEYS.serverUrl)).toBe('http://127.0.0.1:9000');
  });

  it('игнорирует испорченный адрес', () => {
    storageBackend().setItem(STORAGE_KEYS.serverUrl, 'не адрес');
    expect(readServerUrl()).toBe(DEFAULT_SERVER_URL);
  });

  it('хранит и сбрасывает участника', () => {
    writeMemberId(7);
    expect(readMemberId()).toBe(7);
    writeMemberId(null);
    expect(readMemberId()).toBeNull();
  });

  it('переживает испорченный JSON вида', () => {
    storageBackend().setItem(STORAGE_KEYS.view, '{broken');
    expect(readView()).toEqual(DEFAULT_VIEW);
  });

  it('сохраняет настройки вида', () => {
    writeView({ status: 'closed', sort: 'title', nominationSort: 'year' });
    expect(readView()).toEqual({ status: 'closed', sort: 'title', nominationSort: 'year' });
  });

  it('ведёт журнал голосов по паре встреча-участник', () => {
    const key = ledgerKey(1, 2);
    writeLedger({ [key]: [3, 4] });
    expect(readLedger()[key]).toEqual([3, 4]);
  });

  it('отбрасывает журнал неверного формата', () => {
    storageBackend().setItem(STORAGE_KEYS.votes, '{"bad": [1]}');
    expect(readLedger()).toEqual({});
  });
});