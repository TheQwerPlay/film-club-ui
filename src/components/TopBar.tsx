import { useEffect, useState } from 'react';
import type { ClubController, Tab } from '../hooks/useClub';
import { isLoopback } from '../lib/storage';
import { RefreshIcon, ReelIcon, SparkIcon } from './icons';

const TABS: { id: Tab; label: string }[] = [
  { id: 'meetings', label: 'Встречи' },
  { id: 'members', label: 'Участники' },
  { id: 'guide', label: 'Как это работает' },
];

const CONNECTION_LABEL = {
  checking: 'Проверяем связь',
  online: 'Сервер на связи',
  offline: 'Нет связи',
} as const;

export function TopBar({ club }: { club: ClubController }) {
  const [draft, setDraft] = useState(club.serverUrl);

  useEffect(() => setDraft(club.serverUrl), [club.serverUrl]);

  const mixedRisk =
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    club.serverUrl.startsWith('http:') &&
    !isLoopback(club.serverUrl);

  return (
    <header className="topbar">
      <div className="bulbs" aria-hidden="true">
        {Array.from({ length: 28 }, (_, index) => (
          <span key={index} style={{ animationDelay: `${(index % 7) * 0.18}s` }} />
        ))}
      </div>

      <div className="topbar__row topbar__row--main">
        <a className="brand" href="#agenda" onClick={() => club.setTab('meetings')}>
          <span className="brand__reel">
            <ReelIcon />
          </span>
          <span className="brand__text">
            <strong>КИНОКЛУБ</strong>
            <small>голосование за фильм</small>
          </span>
        </a>

        <nav className="tabs" aria-label="Разделы">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tab ${club.tab === tab.id ? 'is-active' : ''}`}
              aria-current={club.tab === tab.id ? 'page' : undefined}
              onClick={() => club.setTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="topbar__status">
          <span className={`pill pill--${club.connection}`} data-testid="connection">
            <i className="dot" />
            {CONNECTION_LABEL[club.connection]}
          </span>
          <button
            type="button"
            className="btn btn--icon btn--ghost"
            aria-label="Обновить данные"
            onClick={() => void club.refresh()}
            disabled={club.loading}
          >
            <RefreshIcon className={club.loading ? 'spin' : undefined} />
          </button>
        </div>
      </div>

      <div className="topbar__row topbar__row--controls">
        <form
          className="server-form"
          onSubmit={(event) => {
            event.preventDefault();
            club.applyServerUrl(draft);
          }}
        >
          <label className="server-form__field">
            <span className="server-form__label">Адрес сервера</span>
            <input
              aria-label="Адрес сервера"
              className="input input--server"
              value={draft}
              spellCheck={false}
              placeholder="localhost:8000"
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <button type="submit" className="btn btn--primary">
            Подключить
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => void club.checkConnection()}
          >
            Проверить
          </button>
        </form>

        <label className="who">
          <span className="who__label">Кто я</span>
          <select
            aria-label="Кто я"
            className="input input--select"
            value={club.memberId ?? ''}
            onChange={(event) =>
              club.selectMember(event.target.value === '' ? null : Number(event.target.value))
            }
          >
            <option value="">— выберите участника —</option>
            {club.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
                {member.is_active ? '' : ' (неактивен)'}
              </option>
            ))}
          </select>
        </label>

        <div className="quota" title="Лимит голосов на одну встречу">
          <span className="quota__label">Мои голоса</span>
          <span className="quota__value">
            {club.votesUsed}
            <i>/{club.votesLimit}</i>
          </span>
          <span className="quota__dots" aria-hidden="true">
            {Array.from({ length: club.votesLimit }, (_, index) => (
              <i key={index} className={index < club.votesUsed ? 'is-used' : ''} />
            ))}
          </span>
        </div>

        <button
          type="button"
          className="btn btn--magenta"
          onClick={() => void club.seedDemo()}
          disabled={club.seeding || club.connection === 'offline'}
        >
          <SparkIcon />
          {club.seeding ? 'Заполняем…' : 'Демо-данные'}
        </button>
      </div>

      {mixedRisk ? (
        <p className="topbar__warning">
          Страница открыта по HTTPS, а сервер — по HTTP. Браузер заблокирует запросы: используйте
          localhost или поднимите сервер по HTTPS.
        </p>
      ) : null}

      {club.seeding && club.seedLog.length > 0 ? (
        <p className="topbar__log" aria-live="polite">
          {club.seedLog[club.seedLog.length - 1]}
        </p>
      ) : null}
    </header>
  );
}