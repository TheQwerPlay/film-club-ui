import type { ClubApi } from './api';
import { ApiError } from './errors';
import type { Member, Meeting, Nomination } from './types';

interface Film {
  title: string;
  year: number;
  director: string;
  duration_min: number;
}

const PEOPLE = [
  { name: 'Аня', email: 'anya@club.ru' },
  { name: 'Борис', email: 'boris@club.ru' },
  { name: 'Вера', email: 'vera@club.ru' },
  { name: 'Глеб', email: 'gleb@club.ru' },
];

const LIVE_FILMS: Film[] = [
  { title: 'Прибытие', year: 2016, director: 'Дени Вильнёв', duration_min: 116 },
  { title: 'Дюна', year: 2021, director: 'Дени Вильнёв', duration_min: 155 },
  { title: 'Сталкер', year: 1979, director: 'Андрей Тарковский', duration_min: 162 },
  { title: 'Бегущий по лезвию 2049', year: 2017, director: 'Дени Вильнёв', duration_min: 164 },
];

const RETRO_FILMS: Film[] = [
  { title: 'Бегущий по лезвию', year: 1982, director: 'Ридли Скотт', duration_min: 117 },
  { title: 'Солярис', year: 1972, director: 'Андрей Тарковский', duration_min: 167 },
];

const LIVE_VOTES: [number, number][] = [
  [0, 0],
  [0, 1],
  [0, 2],
  [1, 0],
  [1, 2],
  [2, 1],
  [3, 3],
];

export interface DemoResult {
  openMeetingId: number;
  closedMeetingId: number;
}

function isoIn(hours: number): string {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

async function ensureMember(api: ClubApi, person: (typeof PEOPLE)[number]): Promise<Member> {
  const existing = (await api.listMembers()).find((member) => member.email === person.email);
  if (existing) return existing;
  try {
    return await api.createMember(person);
  } catch (error) {
    if (error instanceof ApiError && error.code === 'member_exists') {
      const refreshed = (await api.listMembers()).find((member) => member.email === person.email);
      if (refreshed) return refreshed;
    }
    throw error;
  }
}

async function ensureMeeting(
  api: ClubApi,
  title: string,
  deadlineHours: number,
  screeningHours: number,
): Promise<Meeting> {
  const existing = (await api.listMeetings()).find((meeting) => meeting.title === title);
  if (existing) return existing;
  const created = await api.createMeeting({
    title,
    voting_deadline: isoIn(deadlineHours),
    scheduled_at: isoIn(screeningHours),
  });
  return api.openMeeting(created.id);
}

async function collectFilms(
  api: ClubApi,
  meeting: Meeting,
  films: Film[],
  proposerId: (index: number) => number,
): Promise<Nomination[]> {
  const existing = await api.listNominations(meeting.id);
  const result: Nomination[] = [];
  for (const [index, film] of films.entries()) {
    const found = existing.find(
      (item) => item.title.toLowerCase() === film.title.toLowerCase() && item.year === film.year,
    );
    if (found) {
      result.push(found);
      continue;
    }
    if (meeting.status !== 'open') continue;
    try {
      result.push(
        await api.createNomination(meeting.id, { ...film, proposed_by: proposerId(index) }),
      );
    } catch (error) {
      if (
        error instanceof ApiError &&
        ['nomination_duplicate', 'voting_deadline_passed', 'meeting_not_open'].includes(error.code)
      ) {
        continue;
      }
      throw error;
    }
  }
  return result;
}

async function safeVote(api: ClubApi, nominationId: number, memberId: number): Promise<void> {
  try {
    await api.castVote(nominationId, memberId);
  } catch (error) {
    if (
      error instanceof ApiError &&
      [
        'already_voted',
        'vote_limit_exceeded',
        'voting_deadline_passed',
        'meeting_not_open',
        'member_inactive',
      ].includes(error.code)
    ) {
      return;
    }
    throw error;
  }
}

/** Идемпотентно наполняет сервер демо-данными: повторный запуск не плодит дубликаты. */
export async function runDemo(api: ClubApi, log: (message: string) => void): Promise<DemoResult> {
  log('Регистрируем участников клуба…');
  const people = await Promise.all(PEOPLE.map((person) => ensureMember(api, person)));
  const active = people.filter((person) => person.is_active);
  if (active.length === 0) throw new Error('В клубе нет активных участников — добавьте участника');
  const person = (index: number): Member => active[index % active.length];

  log('Собираем открытую встречу «Пятничный показ: фантастика»…');
  const live = await ensureMeeting(api, 'Пятничный показ: фантастика', 72, 78);
  const liveFilms = await collectFilms(api, live, LIVE_FILMS, (index) => person(index).id);
  for (const [filmIndex, personIndex] of LIVE_VOTES) {
    const film = liveFilms[filmIndex];
    if (film) await safeVote(api, film.id, person(personIndex).id);
  }

  log('Собираем закрытую встречу «Ретро-вечер: классика»…');
  const retro = await ensureMeeting(api, 'Ретро-вечер: классика', 24, 30);
  const retroFilms = await collectFilms(api, retro, RETRO_FILMS, (index) => person(index).id);
  if (retroFilms[0]) {
    for (const index of [0, 1, 2]) await safeVote(api, retroFilms[0].id, person(index).id);
  }
  if (retroFilms[1]) await safeVote(api, retroFilms[1].id, person(3).id);

  const fresh = await api.getMeeting(retro.id);
  if (fresh.status === 'open') {
    const results = await api.closeMeeting(retro.id);
    log(
      results.winner
        ? `Итог ретро-вечера: «${results.winner.title}»`
        : 'Ретро-вечер закрыт без победителя — кворум не собран',
    );
  } else {
    log('Ретро-вечер уже закрыт — оставляем как есть');
  }

  const draftExists = (await api.listMeetings()).some((m) => m.title === 'Анонс: нуар-неделя');
  if (!draftExists) {
    log('Добавляем черновик «Анонс: нуар-неделя»…');
    await api.createMeeting({
      title: 'Анонс: нуар-неделя',
      voting_deadline: isoIn(120),
      scheduled_at: isoIn(126),
    });
  }

  return { openMeetingId: live.id, closedMeetingId: retro.id };
}