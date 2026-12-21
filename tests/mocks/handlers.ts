import { HttpResponse, http } from 'msw';
import type {
  Meeting,
  MemberInput,
  MeetingInput,
  Nomination,
  NominationInput,
} from '../../src/lib/types';
import { computeResults, fake, getDb, syncCounts } from './db';

function fail(status: number, code: string, message: string) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

function meetingById(id: string | readonly string[] | undefined): Meeting | undefined {
  return getDb().meetings.find((item) => item.id === Number(id));
}

function nominationById(id: string | readonly string[] | undefined): Nomination | undefined {
  return getDb().nominations.find((item) => item.id === Number(id));
}

function votingActive(meeting: Meeting) {
  if (meeting.status !== 'open') return fail(409, 'meeting_not_open', 'Голосование не открыто');
  const deadline = new Date(`${meeting.voting_deadline}Z`).getTime();
  if (Date.now() > deadline) return fail(409, 'voting_deadline_passed', 'Срок истёк');
  return null;
}

export const handlers = [
  http.get('*/health', () => HttpResponse.json({ status: 'ok', database: 'ok' })),

  http.get('*/api/members', ({ request }) => {
    const activeOnly = new URL(request.url).searchParams.get('active_only') === 'true';
    const list = getDb().members.filter((member) => !activeOnly || member.is_active);
    return HttpResponse.json(list);
  }),

  http.post('*/api/members', async ({ request }) => {
    const body = (await request.json()) as MemberInput;
    const db = getDb();
    const email = body.email.toLowerCase();
    if (db.members.some((member) => member.email === email)) {
      return fail(409, 'member_exists', 'Участник уже зарегистрирован');
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || body.name.trim().length < 2) {
      return fail(422, 'validation_error', 'Некорректные данные');
    }
    const member = {
      id: fake.nextId(),
      name: body.name.trim(),
      email,
      is_active: true,
      created_at: fake.nowStamp(),
    };
    db.members.push(member);
    return HttpResponse.json(member, { status: 201 });
  }),

  http.get('*/api/meetings', ({ request }) => {
    const status = new URL(request.url).searchParams.get('status');
    const list = [...getDb().meetings]
      .filter((meeting) => !status || meeting.status === status)
      .sort((a, b) => b.id - a.id);
    return HttpResponse.json(list);
  }),

  http.post('*/api/meetings', async ({ request }) => {
    const body = (await request.json()) as MeetingInput;
    if (body.voting_deadline >= body.scheduled_at) {
      return fail(422, 'validation_error', 'Дедлайн должен быть раньше показа');
    }
    const meeting: Meeting = {
      id: fake.nextId(),
      title: body.title,
      status: 'draft',
      scheduled_at: body.scheduled_at.replace('Z', ''),
      voting_deadline: body.voting_deadline.replace('Z', ''),
      winner_nomination_id: null,
      created_at: fake.nowStamp(),
    };
    getDb().meetings.push(meeting);
    return HttpResponse.json(meeting, { status: 201 });
  }),

  http.get('*/api/meetings/:id', ({ params }) => {
    const meeting = meetingById(params.id);
    return meeting ? HttpResponse.json(meeting) : fail(404, 'not_found', 'Встреча не найдена');
  }),

  http.post('*/api/meetings/:id/open', ({ params }) => {
    const meeting = meetingById(params.id);
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    if (meeting.status !== 'draft') return fail(409, 'meeting_not_draft', 'Не черновик');
    meeting.status = 'open';
    return HttpResponse.json(meeting);
  }),

  http.post('*/api/meetings/:id/close', ({ params }) => {
    const meeting = meetingById(params.id);
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    if (meeting.status !== 'open') return fail(409, 'meeting_not_open', 'Не открыта');
    meeting.status = 'closed';
    const results = computeResults(meeting, true);
    meeting.winner_nomination_id = results.winner?.nomination_id ?? null;
    return HttpResponse.json(results);
  }),

  http.post('*/api/meetings/:id/cancel', ({ params }) => {
    const meeting = meetingById(params.id);
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    if (meeting.status === 'closed' || meeting.status === 'cancelled') {
      return fail(409, 'meeting_not_cancellable', 'Нельзя отменить');
    }
    meeting.status = 'cancelled';
    return HttpResponse.json(meeting);
  }),

  http.get('*/api/meetings/:id/results', ({ params }) => {
    const meeting = meetingById(params.id);
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    return HttpResponse.json(computeResults(meeting));
  }),

  http.get('*/api/meetings/:id/nominations', ({ params }) => {
    const meeting = meetingById(params.id);
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    syncCounts();
    return HttpResponse.json(
      getDb().nominations.filter((item) => item.meeting_id === meeting.id),
    );
  }),

  http.post('*/api/meetings/:id/nominations', async ({ params, request }) => {
    const meeting = meetingById(params.id);
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    const blocked = votingActive(meeting);
    if (blocked) return blocked;

    const body = (await request.json()) as NominationInput;
    const db = getDb();
    const proposer = db.members.find((member) => member.id === body.proposed_by);
    if (!proposer) return fail(404, 'not_found', 'Участник не найден');
    if (!proposer.is_active) return fail(403, 'member_inactive', 'Участник неактивен');
    if (body.year < 1888 || body.year > new Date().getFullYear() + 5) {
      return fail(422, 'validation_error', 'Некорректный год');
    }
    const key = `${body.title.trim().toLowerCase()}::${body.year}`;
    const duplicate = db.nominations.some(
      (item) =>
        item.meeting_id === meeting.id && `${item.title.toLowerCase()}::${item.year}` === key,
    );
    if (duplicate) return fail(409, 'nomination_duplicate', 'Фильм уже предложен');

    const created: Nomination = {
      id: fake.nextId(),
      meeting_id: meeting.id,
      title: body.title.trim(),
      year: body.year,
      director: body.director ?? null,
      duration_min: body.duration_min ?? 100,
      description: body.description ?? null,
      proposed_by: body.proposed_by,
      created_at: fake.nowStamp(),
      votes_count: 0,
    };
    db.nominations.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.delete('*/api/nominations/:id', ({ params }) => {
    const nomination = nominationById(params.id);
    if (!nomination) return fail(404, 'not_found', 'Номинация не найдена');
    const db = getDb();
    if (db.votes.some((vote) => vote.nomination_id === nomination.id)) {
      return fail(409, 'nomination_has_votes', 'За фильм уже голосовали');
    }
    db.nominations = db.nominations.filter((item) => item.id !== nomination.id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('*/api/nominations/:id/votes', async ({ params, request }) => {
    const nomination = nominationById(params.id);
    if (!nomination) return fail(404, 'not_found', 'Номинация не найдена');
    const body = (await request.json()) as { member_id: number };
    const db = getDb();
    const member = db.members.find((item) => item.id === body.member_id);
    if (!member) return fail(404, 'not_found', 'Участник не найден');
    const meeting = meetingById(String(nomination.meeting_id));
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    const blocked = votingActive(meeting);
    if (blocked) return blocked;
    if (!member.is_active) return fail(403, 'member_inactive', 'Участник неактивен');
    if (db.votes.some((v) => v.nomination_id === nomination.id && v.member_id === member.id)) {
      return fail(409, 'already_voted', 'Голос уже отдан');
    }
    const meetingNominationIds = new Set(
      db.nominations.filter((item) => item.meeting_id === meeting.id).map((item) => item.id),
    );
    const used = db.votes.filter(
      (vote) => vote.member_id === member.id && meetingNominationIds.has(vote.nomination_id),
    ).length;
    if (used >= 3) return fail(409, 'vote_limit_exceeded', 'Лимит голосов исчерпан');

    const vote = { id: fake.nextId(), nomination_id: nomination.id, member_id: member.id };
    db.votes.push(vote);
    syncCounts();
    return HttpResponse.json(
      {
        id: vote.id,
        nomination_id: vote.nomination_id,
        member_id: vote.member_id,
        created_at: fake.nowStamp(),
        votes_used: used + 1,
        votes_limit: 3,
      },
      { status: 201 },
    );
  }),

  http.delete('*/api/nominations/:id/votes/:memberId', ({ params }) => {
    const nomination = nominationById(params.id);
    if (!nomination) return fail(404, 'not_found', 'Номинация не найдена');
    const meeting = meetingById(String(nomination.meeting_id));
    if (!meeting) return fail(404, 'not_found', 'Встреча не найдена');
    const blocked = votingActive(meeting);
    if (blocked) return blocked;
    const db = getDb();
    const memberId = Number(params.memberId);
    const exists = db.votes.some(
      (vote) => vote.nomination_id === nomination.id && vote.member_id === memberId,
    );
    if (!exists) return fail(404, 'vote_not_found', 'Голос не найден');
    db.votes = db.votes.filter(
      (vote) => !(vote.nomination_id === nomination.id && vote.member_id === memberId),
    );
    syncCounts();
    return new HttpResponse(null, { status: 204 });
  }),
];