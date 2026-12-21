import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  fromInputValue,
  hueFromString,
  initials,
  parseServerDate,
  plural,
  timeLeft,
  toInputValue,
  votesWord,
} from '../src/lib/format';

describe('даты', () => {
  it('трактует дату без зоны как UTC', () => {
    expect(parseServerDate('2026-12-19T18:00:00').toISOString()).toBe('2026-12-19T18:00:00.000Z');
  });

  it('не сдвигает дату с явной зоной', () => {
    expect(parseServerDate('2026-12-19T18:00:00+03:00').toISOString()).toBe(
      '2026-12-19T15:00:00.000Z',
    );
  });

  it('переводит значение datetime-local в ISO и обратно', () => {
    const iso = fromInputValue('2026-12-19T18:00');
    expect(parseServerDate(iso).getTime()).toBe(new Date('2026-12-19T18:00').getTime());
    expect(toInputValue(new Date(iso))).toBe('2026-12-19T18:00');
  });

  it('считает обратный отсчёт и просрочку', () => {
    const future = new Date(Date.now() + 90 * 60_000).toISOString();
    const past = new Date(Date.now() - 60_000).toISOString();
    expect(timeLeft(future).text).toMatch(/ч/);
    expect(timeLeft(future).urgent).toBe(true);
    expect(timeLeft(past).expired).toBe(true);
  });
});

describe('текст', () => {
  it('склоняет голоса', () => {
    expect(votesWord(1)).toBe('1 голос');
    expect(votesWord(2)).toBe('2 голоса');
    expect(votesWord(5)).toBe('5 голосов');
    expect(plural(11, ['фильм', 'фильма', 'фильмов'])).toBe('фильмов');
  });

  it('показывает длительность', () => {
    expect(formatDuration(116)).toBe('1 ч 56 мин');
    expect(formatDuration(60)).toBe('1 ч');
    expect(formatDuration(45)).toBe('45 мин');
    expect(formatDuration(0)).toBe('—');
  });

  it('делает инициалы и устойчивый оттенок постера', () => {
    expect(initials('Бегущий по лезвию')).toBe('БП');
    expect(initials('Дюна')).toBe('ДЮ');
    expect(hueFromString('Дюна2021')).toBe(hueFromString('Дюна2021'));
    expect(hueFromString('Дюна2021')).toBeGreaterThanOrEqual(0);
    expect(hueFromString('Дюна2021')).toBeLessThan(360);
  });
});