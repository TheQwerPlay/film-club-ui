import { describe, expect, it } from 'vitest';
import { ApiError, describeError, messageForCode } from '../src/lib/errors';

describe('describeError', () => {
  it('переводит код лимита голосов в понятное сообщение', () => {
    const described = describeError(new ApiError('vote_limit_exceeded', 'limit', 409));
    expect(described.title).toMatch(/Лимит голосов/);
    expect(described.tone).toBe('warning');
  });

  it('объясняет сетевую ошибку и подсказывает про контейнер', () => {
    const described = describeError(new ApiError('network_error', 'нет сети'));
    expect(described.title).toBe('Сервер недоступен');
    expect(described.hint).toMatch(/контейнер/);
    expect(described.tone).toBe('danger');
  });

  it('показывает исходный текст для неизвестного кода', () => {
    const described = describeError(new ApiError('brand_new_code', 'Что-то пошло не так', 500));
    expect(described.title).toBe('Что-то пошло не так');
    expect(described.hint).toContain('brand_new_code');
  });

  it('обрабатывает обычные ошибки и произвольные значения', () => {
    expect(describeError(new Error('Сбой')).title).toBe('Сбой');
    expect(describeError('строка').title).toBe('Неизвестная ошибка');
  });

  it('хранит статус и детали ответа', () => {
    const error = new ApiError('validation_error', 'плохие данные', 422, [{ loc: ['year'] }]);
    expect(error.status).toBe(422);
    expect(error.details).toEqual([{ loc: ['year'] }]);
    expect(messageForCode('already_voted')).toMatch(/уже отдан/);
  });
});