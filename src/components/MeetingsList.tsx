import { useMemo, useState } from 'react';
import type { ClubController } from '../hooks/useClub';
import { formatDateTime, fromInputValue, timeLeft, toInputValue } from '../lib/format';
import type { Meeting, MeetingStatus } from '../lib/types';
import { PlusIcon, SearchIcon, TicketIcon } from './icons';

const FILTERS: { id: MeetingStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'open', label: 'Идёт голосование' },
  { id: 'draft', label: 'Черновики' },
  { id: 'closed', label: 'Закрытые' },
  { id: 'cancelled', label: 'Отменённые' },
];

export const STATUS_LABEL: Record<MeetingStatus, string> = {
  draft: 'черновик',
  open: 'идёт голосование',
  closed: 'закрыта',
  cancelled: 'отменена',
};

function defaultDates() {
  const deadline = new Date(Date.now() + 3 * 86_400_000);
  deadline.setMinutes(0, 0, 0);
  const screening = new Date(deadline.getTime() + 6 * 3_600_000);
  return { deadline: toInputValue(deadline), screening: toInputValue(screening) };
}

export function MeetingsList({ club }: { club: ClubController }) {
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [dates, setDates] = useState(defaultDates);
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = club.meetings.filter((meeting) => {
      const byStatus = club.view.status === 'all' || meeting.status === club.view.status;
      const byQuery = needle === '' || meeting.title.toLowerCase().includes(needle);
      return byStatus && byQuery;
    });
    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (club.view.sort) {
        case 'title':
          return a.title.localeCompare(b.title, 'ru');
        case 'scheduled':
          return a.scheduled_at.localeCompare(b.scheduled_at);
        case 'deadline':
          return a.voting_deadline.localeCompare(b.voting_deadline);
        default:
          return b.id - a.id;
      }
    });
    return sorted;
  }, [club.meetings, club.view.sort, club.view.status, query]);

  const counts = useMemo(() => {
    const map = new Map<string, number>([['all', club.meetings.length]]);
    for (const meeting of club.meetings) {
      map.set(meeting.status, (map.get(meeting.status) ?? 0) + 1);
    }
    return map;
  }, [club.meetings]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (title.trim().length < 3) {
      setError('Название встречи — минимум 3 символа');
      return;
    }
    try {
      const scheduled = fromInputValue(dates.screening);
      const deadline = fromInputValue(dates.deadline);
      if (deadline >= scheduled) {
        setError('Дедлайн голосования должен быть раньше показа');
        return;
      }
      const ok = await club.createMeeting({
        title: title.trim(),
        scheduled_at: scheduled,
        voting_deadline: deadline,
      });
      if (ok) {
        setTitle('');
        setDates(defaultDates());
        setFormOpen(false);
      }
    } catch {
      setError('Проверьте дату и время');
    }
  }

  return (
    <section className="panel agenda" id="agenda">
      <div className="panel__head">
        <h2 className="panel__title">
          <TicketIcon /> Афиша встреч
        </h2>
        <button
          type="button"
          className="btn btn--primary btn--small"
          onClick={() => setFormOpen((prev) => !prev)}
          aria-expanded={formOpen}
        >
          <PlusIcon /> Новая встреча
        </button>
      </div>

      {formOpen ? (
        <form className="form ticket" onSubmit={submit} data-testid="meeting-form">
          <label className="field">
            <span>Название встречи</span>
            <input
              className="input"
              value={title}
              placeholder="Субботний показ: фантастика"
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <div className="form__row">
            <label className="field">
              <span>Дедлайн голосования</span>
              <input
                className="input"
                type="datetime-local"
                value={dates.deadline}
                onChange={(event) => setDates((prev) => ({ ...prev, deadline: event.target.value }))}
              />
            </label>
            <label className="field">
              <span>Показ</span>
              <input
                className="input"
                type="datetime-local"
                value={dates.screening}
                onChange={(event) =>
                  setDates((prev) => ({ ...prev, screening: event.target.value }))
                }
              />
            </label>
          </div>
          {error ? <p className="form__error">{error}</p> : null}
          <div className="form__actions">
            <button className="btn btn--primary" type="submit" disabled={club.busy === 'meeting:create'}>
              Создать встречу
            </button>
            <button className="btn btn--ghost" type="button" onClick={() => setFormOpen(false)}>
              Отмена
            </button>
          </div>
        </form>
      ) : null}

      <div className="filters">
        <label className="search">
          <SearchIcon />
          <input
            aria-label="Поиск встреч"
            className="input input--bare"
            placeholder="Поиск по названию…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="sort">
          <span className="sort__label">Сортировка</span>
          <select
            aria-label="Сортировка встреч"
            className="input input--select input--small"
            value={club.view.sort}
            onChange={(event) =>
              club.setView({ sort: event.target.value as ClubController['view']['sort'] })
            }
          >
            <option value="created">Сначала новые</option>
            <option value="scheduled">По дате показа</option>
            <option value="deadline">По дедлайну</option>
            <option value="title">По названию</option>
          </select>
        </label>
      </div>

      <div className="chips" role="group" aria-label="Фильтр по статусу">
        {FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            className={`chip ${club.view.status === filter.id ? 'is-active' : ''}`}
            onClick={() => club.setView({ status: filter.id })}
          >
            {filter.label}
            <i>{counts.get(filter.id) ?? 0}</i>
          </button>
        ))}
      </div>

      {club.loading ? (
        <ul className="meeting-list">
          {[0, 1, 2].map((index) => (
            <li key={index} className="skeleton skeleton--card" />
          ))}
        </ul>
      ) : visible.length === 0 ? (
        <div className="empty">
          <Reel />
          <p className="empty__title">
            {club.meetings.length === 0 ? 'В клубе пока нет встреч' : 'Ничего не найдено'}
          </p>
          <p className="empty__hint">
            {club.meetings.length === 0
              ? 'Создайте первую встречу или нажмите «Демо-данные» — появится афиша с голосами и итогами.'
              : 'Измените фильтр или поисковый запрос.'}
          </p>
        </div>
      ) : (
        <ul className="meeting-list">
          {visible.map((meeting, index) => (
            <MeetingRow
              key={meeting.id}
              meeting={meeting}
              index={index}
              active={club.selectedId === meeting.id}
              onSelect={() => club.selectMeeting(meeting.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function MeetingRow({
  meeting,
  index,
  active,
  onSelect,
}: {
  meeting: Meeting;
  index: number;
  active: boolean;
  onSelect: () => void;
}) {
  const countdown = timeLeft(meeting.voting_deadline);
  return (
    <li style={{ ['--i' as string]: index }}>
      <button
        type="button"
        className={`meeting-card ${active ? 'is-active' : ''} meeting-card--${meeting.status}`}
        onClick={onSelect}
        data-testid={`meeting-${meeting.id}`}
      >
        <span className="meeting-card__strip" aria-hidden="true" />
        <span className="meeting-card__body">
          <span className="meeting-card__top">
            <span className={`badge badge--${meeting.status}`}>{STATUS_LABEL[meeting.status]}</span>
            {meeting.winner_nomination_id !== null ? (
              <span className="badge badge--winner">есть победитель</span>
            ) : null}
          </span>
          <strong className="meeting-card__title">{meeting.title}</strong>
          <span className="meeting-card__meta">
            <span>Показ: {formatDateTime(meeting.scheduled_at)}</span>
            <span
              className={`countdown ${countdown.expired ? 'is-expired' : ''} ${
                countdown.urgent ? 'is-urgent' : ''
              }`}
            >
              {meeting.status === 'open' ? `до конца: ${countdown.text}` : `дедлайн: ${countdown.text}`}
            </span>
          </span>
        </span>
        <span className="meeting-card__arrow" aria-hidden="true">
          →
        </span>
      </button>
    </li>
  );
}

function Reel() {
  return (
    <svg className="empty__art" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="42" fill="none" stroke="url(#g1)" strokeWidth="3" />
      <circle cx="60" cy="38" r="9" fill="#ffb020" opacity=".85" />
      <circle cx="79" cy="70" r="9" fill="#ff2d95" opacity=".85" />
      <circle cx="41" cy="70" r="9" fill="#22d3ee" opacity=".85" />
      <circle cx="60" cy="60" r="6" fill="#b6ff3d" />
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffb020" />
          <stop offset="50%" stopColor="#ff2d95" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
    </svg>
  );
}