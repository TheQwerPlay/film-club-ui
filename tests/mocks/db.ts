import type {
  Meeting,
  MeetingResults,
  MeetingStatus,
  Member,
  Nomination,
  Standing,
} from '../../src/lib/types';

interface Vote {
  id: number;
  nomination_id: number;
  member_id: number;
}

export interface FakeDb {
  members: Member[];
  meetings: Meeting[];
  nominations: Nomination[];
  votes: Vote[];
  seq: number;
}

let db: FakeDb = emptyDb();

function emptyDb(): FakeDb {
  return { members: [], meetings: [], nominations: [], votes: [], seq: 1 };
}

function nextId(): number {
  db.seq += 1;
  return db.seq;
}

function stamp(offsetMinutes: number): string {
  return new Date(Date.UTC(2026, 11, 1, 12, offsetMinutes)).toISOString().replace('Z', '');
}

export function resetDb(options: { empty?: boolean } = {}): void {
  db = emptyDb();
  if (options.empty) return;

  db.members = [
    { id: 1, name: 'Аня', email: 'anya@club.ru', is_active: true, created_at: stamp(0) },
    { id: 2, name: 'Борис', email: 'boris@club.ru', is_active: true, created_at: stamp(1) },
    { id: 3, name: 'Вера', email: 'vera@club.ru', is_active: true, created_at: stamp(2) },
    { id: 4, name: 'Глеб', email: 'gleb@club.ru', is_active: false, created_at: stamp(3) },
  ];

  db.meetings = [
    {
      id: 1,
      title: 'Пятничный показ: фантастика',
      status: 'open',
      scheduled_at: new Date(Date.now() + 80 * 3_600_000).toISOString().replace('Z', ''),
      voting_deadline: new Date(Date.now() + 72 * 3_600_000).toISOString().replace('Z', ''),
      winner_nomination_id: null,
      created_at: stamp(4),
    },
    {
      id: 2,
      title: 'Ретро-вечер: классика',
      status: 'closed',
      scheduled_at: new Date(Date.now() + 30 * 3_600_000).toISOString().replace('Z', ''),
      voting_deadline: new Date(Date.now() + 24 * 3_600_000).toISOString().replace('Z', ''),
      winner_nomination_id: 4,
      created_at: stamp(5),
    },
    {
      id: 3,
      title: 'Анонс: нуар-неделя',
      status: 'draft',
      scheduled_at: new Date(Date.now() + 126 * 3_600_000).toISOString().replace('Z', ''),
      voting_deadline: new Date(Date.now() + 120 * 3_600_000).toISOString().replace('Z', ''),
      winner_nomination_id: null,
      created_at: stamp(6),
    },
  ];

  db.nominations = [
    nomination(1, 1, 'Прибытие', 2016, 'Дени Вильнёв', 116, 1, stamp(10)),
    nomination(2, 1, 'Дюна', 2021, 'Дени Вильнёв', 155, 2, stamp(11)),
    nomination(3, 1, 'Сталкер', 1979, 'Андрей Тарковский', 162, 3, stamp(12)),
    nomination(4, 2, 'Бегущий по лезвию', 1982, 'Ридли Скотт', 117, 1, stamp(13)),
    nomination(5, 2, 'Солярис', 1972, 'Андрей Тарковский', 167, 3, stamp(14)),
  ];

  db.votes = [
    { id: 1, nomination_id: 1, member_id: 1 },
    { id: 2, nomination_id: 1, member_id: 2 },
    { id: 3, nomination_id: 2, member_id: 3 },
    { id: 4, nomination_id: 4, member_id: 1 },
    { id: 5, nomination_id: 4, member_id: 2 },
    { id: 6, nomination_id: 4, member_id: 3 },
    { id: 7, nomination_id: 5, member_id: 2 },
  ];

  db.seq = 100;
  syncCounts();
}

function nomination(
  id: number,
  meetingId: number,
  title: string,
  year: number,
  director: string,
  duration: number,
  proposer: number,
  createdAt: string,
): Nomination {
  return {
    id,
    meeting_id: meetingId,
    title,
    year,
    director,
    duration_min: duration,
    description: null,
    proposed_by: proposer,
    created_at: createdAt,
    votes_count: 0,
  };
}

export function getDb(): FakeDb {
  return db;
}

export function syncCounts(): void {
  for (const item of db.nominations) {
    item.votes_count = db.votes.filter((vote) => vote.nomination_id === item.id).length;
  }
}

export function computeResults(meeting: Meeting, finalize?: boolean): MeetingResults {
  const list = db.nominations.filter((item) => item.meeting_id === meeting.id);
  const rows = list.map((item) => ({
    item,
    votes: db.votes.filter((vote) => vote.nomination_id === item.id).length,
  }));
  rows.sort(
    (a, b) =>
      b.votes - a.votes ||
      a.item.created_at.localeCompare(b.item.created_at) ||
      a.item.id - b.item.id,
  );

  const standings: Standing[] = rows.map((row, index) => ({
    nomination_id: row.item.id,
    title: row.item.title,
    year: row.item.year,
    votes: row.votes,
    position: index + 1,
  }));

  const ids = new Set(list.map((item) => item.id));
  const voters = new Set(
    db.votes.filter((vote) => ids.has(vote.nomination_id)).map((vote) => vote.member_id),
  ).size;

  const shouldFinalize = finalize ?? meeting.status === 'closed';
  const quorumReached = voters >= 2;
  const winner =
    shouldFinalize && quorumReached && standings.length > 0 && standings[0].votes > 0
      ? standings[0]
      : null;

  return {
    meeting_id: meeting.id,
    status: meeting.status,
    voting_deadline: meeting.voting_deadline,
    total_votes: standings.reduce((sum, row) => sum + row.votes, 0),
    voters,
    quorum_required: 2,
    quorum_reached: quorumReached,
    winner,
    standings,
  };
}

export const fake = {
  nextId,
  stamp,
  nowStamp: () => new Date().toISOString().replace('Z', ''),
  statusOf: (meeting: Meeting): MeetingStatus => meeting.status,
};