import { useMemo, useState } from 'react';
import type { ClubController } from '../hooks/useClub';
import { formatDateTime, formatDuration, timeLeft, votesWord } from '../lib/format';
import type { Nomination } from '../lib/types';
import { STATUS_LABEL } from './MeetingsList';
import { NominationForm } from './NominationForm';
import { Poster } from './Poster';
import { ResultsPanel } from './ResultsPanel';
import {
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  LockIcon,
  PlayIcon,
  RefreshIcon,
  SearchIcon,
} from './icons';

const STEPS = ['draft', 'open', 'closed'] as const;

export function MeetingDetail({ club }: { club: ClubController }) {
  const meeting = club.selectedMeeting;
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = club.nominations.filter(
      (item) =>
        needle === '' ||
        item.title.toLowerCase().includes(needle) ||
        (item.director ?? '').toLowerCase().includes(needle),
    );
    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (club.view.nominationSort) {
        case 'title':
          return a.title.localeCompare(b.title, 'ru');
        case 'year':
          return b.year - a.year;
        case 'duration':
          return a.duration_min - b.duration_min;
        default:
          return b.votes_count - a.votes_count || a.id - b.id;
      }
    });
    return sorted;
  }, [club.nominations, club.view.nominationSort, query]);

  if (!meeting) {
    return (
      <section className="panel detail detail--empty" data-open={club.drawerOpen}>
        <div className="empty">
          <p className="empty__title">Выберите встречу</p>
          <p className="empty__hint">
            Слева — афиша клуба. Откройте встречу, чтобы увидеть программу, отдать голос и подвести
            итог.
          </p>
        </div>
      </section>
    );
  }

  const countdown = timeLeft(meeting.voting_deadline);
  const votingLive = meeting.status === 'open' && !countdown.expired;
  const stepIndex = STEPS.indexOf(meeting.status as (typeof STEPS)[number]);

  return (
    <section className="panel detail" data-open={club.drawerOpen} data-testid="meeting-detail">
      <button
        type="button"
        className="detail__close btn btn--icon btn--ghost"
        aria-label="Закрыть встречу"
        onClick={club.closeDrawer}
      >
        <CloseIcon />
      </button>

      <header className="detail__head">
        <span className={`badge badge--${meeting.status}`}>{STATUS_LABEL[meeting.status]}</span>
        <h2 className="detail__title">{meeting.title}</h2>
        <p className="detail__meta">
          <span>Показ: {formatDateTime(meeting.scheduled_at)}</span>
          <span className={countdown.expired ? 'is-expired' : countdown.urgent ? 'is-urgent' : ''}>
            Дедлайн: {formatDateTime(meeting.voting_deadline)} · {countdown.text}
          </span>
        </p>
        {meeting.status !== 'cancelled' ? (
          <ol className="steps" aria-label="Жизненный цикл встречи">
            {STEPS.map((step, index) => (
              <li key={step} className={index <= stepIndex ? 'is-done' : ''}>
                <i />
                {STATUS_LABEL[step]}
              </li>
            ))}
          </ol>
        ) : null}
      </header>

      <div className="detail__actions">
        {meeting.status === 'draft' ? (
          <button
            type="button"
            className="btn btn--primary"
            disabled={club.busy === `meeting:open:${meeting.id}`}
            onClick={() => void club.openMeeting(meeting.id)}
          >
            <PlayIcon /> Открыть голосование
          </button>
        ) : null}
        {meeting.status === 'open' ? (
          <button
            type="button"
            className="btn btn--magenta"
            disabled={club.busy === `meeting:close:${meeting.id}`}
            onClick={() => void club.closeMeeting(meeting.id)}
          >
            <LockIcon /> Закрыть и подвести итог
          </button>
        ) : null}
        {meeting.status === 'draft' || meeting.status === 'open' ? (
          <button
            type="button"
            className="btn btn--danger-ghost"
            disabled={club.busy === `meeting:cancel:${meeting.id}`}
            onClick={() => void club.cancelMeeting(meeting.id)}
          >
            Отменить встречу
          </button>
        ) : null}
        <button type="button" className="btn btn--ghost" onClick={() => void club.refresh()}>
          <RefreshIcon /> Обновить
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={club.exportResults}
          disabled={!club.results}
        >
          <DownloadIcon /> Экспорт CSV
        </button>
      </div>

      {votingLive ? <NominationForm club={club} /> : null}

      <div className="detail__listhead">
        <h3 className="section-title">Программа · {club.nominations.length}</h3>
        <label className="search search--small">
          <SearchIcon />
          <input
            aria-label="Поиск фильмов"
            className="input input--bare"
            placeholder="Фильтр по фильму…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <select
          aria-label="Сортировка фильмов"
          className="input input--select input--small"
          value={club.view.nominationSort}
          onChange={(event) =>
            club.setView({
              nominationSort: event.target.value as ClubController['view']['nominationSort'],
            })
          }
        >
          <option value="votes">По голосам</option>
          <option value="title">По названию</option>
          <option value="year">По году</option>
          <option value="duration">По длительности</option>
        </select>
      </div>

      {club.detailLoading ? (
        <ul className="nominations">
          {[0, 1].map((index) => (
            <li key={index} className="skeleton skeleton--row" />
          ))}
        </ul>
      ) : list.length === 0 ? (
        <p className="notice" data-testid="nominations-empty">
          {club.nominations.length === 0
            ? 'Фильмов пока нет. Предложите первый — форма выше.'
            : 'Под фильтр ничего не подходит.'}
        </p>
      ) : (
        <ul className="nominations" data-testid="nominations">
          {list.map((nomination, index) => (
            <NominationCard
              key={nomination.id}
              club={club}
              nomination={nomination}
              index={index}
              mine={club.myVotes.includes(nomination.id)}
              votingLive={votingLive}
            />
          ))}
        </ul>
      )}

      <ResultsPanel club={club} />
    </section>
  );
}

function NominationCard({
  club,
  nomination,
  index,
  mine,
  votingLive,
}: {
  club: ClubController;
  nomination: Nomination;
  index: number;
  mine: boolean;
  votingLive: boolean;
}) {
  const proposer = club.members.find((member) => member.id === nomination.proposed_by);
  const busy = club.busy === `vote:${nomination.id}`;

  return (
    <li
      className={`nomination ${mine ? 'is-mine' : ''}`}
      style={{ ['--i' as string]: index }}
      data-testid={`nomination-${nomination.id}`}
    >
      <Poster title={nomination.title} year={nomination.year} />
      <div className="nomination__body">
        <p className="nomination__title">
          {nomination.title} <i>{nomination.year}</i>
        </p>
        <p className="nomination__meta">
          {nomination.director ? <span>{nomination.director}</span> : null}
          <span>{formatDuration(nomination.duration_min)}</span>
          {proposer ? <span>предложил {proposer.name}</span> : null}
        </p>
        {nomination.description ? (
          <p className="nomination__description">{nomination.description}</p>
        ) : null}
      </div>
      <div className="nomination__side">
        <span className="nomination__count" data-testid={`count-${nomination.id}`}>
          {nomination.votes_count}
          <i>{votesWord(nomination.votes_count).replace(/^\d+\s/, '')}</i>
        </span>
        <button
          type="button"
          className={`btn vote-btn ${mine ? 'is-mine' : ''}`}
          disabled={!votingLive || busy}
          onClick={() => void club.toggleVote(nomination)}
          aria-pressed={mine}
        >
          {mine ? <CheckIcon /> : null}
          {mine ? 'Ваш голос' : 'Голосовать'}
        </button>
        {votingLive && nomination.votes_count === 0 ? (
          <button
            type="button"
            className="btn btn--tiny btn--danger-ghost"
            disabled={club.busy === `nomination:delete:${nomination.id}`}
            onClick={() => void club.removeNomination(nomination)}
          >
            Снять
          </button>
        ) : null}
      </div>
    </li>
  );
}