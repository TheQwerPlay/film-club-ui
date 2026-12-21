import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { createApi } from '../src/lib/api';
import { ApiError } from '../src/lib/errors';
import { server } from './mocks/server';

const api = createApi('http://localhost:8000');

describe('api client', () => {
  it('проверяет здоровье сервера', async () => {
    await expect(api.health()).resolves.toEqual({ status: 'ok', database: 'ok' });
  });

  it('получает участников и встречи', async () => {
    const members = await api.listMembers();
    expect(members).toHaveLength(4);
    const meetings = await api.listMeetings();
    expect(meetings[0].id).toBe(3);
  });

  it('фильтрует встречи по статусу', async () => {
    const open = await api.listMeetings('open');
    expect(open).toHaveLength(1);
    expect(open[0].title).toMatch(/фантастика/);
  });

  it('превращает конверт ошибки в ApiError с кодом', async () => {
    await expect(api.createMember({ name: 'Дубль', email: 'anya@club.ru' })).rejects.toMatchObject({
      code: 'member_exists',
      status: 409,
    });
  });

  it('отдаёт голос и возвращает счётчик использованных голосов', async () => {
    const receipt = await api.castVote(3, 1);
    expect(receipt.votes_used).toBe(2);
    expect(receipt.votes_limit).toBe(3);
  });

  it('отзывает голос без тела ответа', async () => {
    await expect(api.revokeVote(1, 1)).resolves.toBeUndefined();
    const nominations = await api.listNominations(1);
    expect(nominations.find((item) => item.id === 1)?.votes_count).toBe(1);
  });

  it('читает итоги с кворумом и победителем', async () => {
    const results = await api.results(2);
    expect(results.quorum_reached).toBe(true);
    expect(results.winner?.title).toBe('Бегущий по лезвию');
  });

  it('сообщает о сетевой ошибке кодом network_error', async () => {
    server.use(http.get('*/health', () => HttpResponse.error()));
    await expect(api.health()).rejects.toBeInstanceOf(ApiError);
    await expect(api.health()).rejects.toMatchObject({ code: 'network_error' });
  });

  it('сохраняет код ошибки при голосовании сверх лимита', async () => {
    await api.castVote(2, 1);
    await api.castVote(3, 1);
    await expect(api.castVote(1, 1)).rejects.toMatchObject({ code: 'already_voted' });
  });
});