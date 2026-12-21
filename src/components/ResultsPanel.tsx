import type { ClubController } from '../hooks/useClub';
import { chartColor, votesWord } from '../lib/format';
import { SparkIcon } from './icons';

export function ResultsPanel({ club }: { club: ClubController }) {
  const results = club.results;
  if (!results) return null;

  const max = Math.max(1, ...results.standings.map((item) => item.votes));
  const quorumPercent = Math.min(100, (results.voters / Math.max(1, results.quorum_required)) * 100);

  return (
    <section className="results" data-testid="results">
      <div className="results__head">
        <h3 className="section-title">Итоги и рейтинг</h3>
        <span className={`badge ${results.quorum_reached ? 'badge--ok' : 'badge--warn'}`}>
          {results.quorum_reached ? 'кворум собран' : 'кворум не собран'}
        </span>
      </div>

      <div className="metrics">
        <div className="metric">
          <span className="metric__value">{results.total_votes}</span>
          <span className="metric__label">голосов всего</span>
        </div>
        <div className="metric">
          <span className="metric__value">{results.voters}</span>
          <span className="metric__label">проголосовало</span>
        </div>
        <div className="metric">
          <span className="metric__value">{results.standings.length}</span>
          <span className="metric__label">фильмов в программе</span>
        </div>
        <div className="metric metric--quorum">
          <span className="metric__value">
            {results.voters}
            <i>/{results.quorum_required}</i>
          </span>
          <span className="metric__label">явка к кворуму</span>
          <span className="meter">
            <i style={{ width: `${quorumPercent}%` }} />
          </span>
        </div>
      </div>

      {results.winner ? (
        <article className="winner" data-testid="winner">
          <span className="winner__sweep" aria-hidden="true" />
          <span className="winner__crown">
            <SparkIcon />
          </span>
          <div>
            <p className="winner__label">Фильм встречи</p>
            <p className="winner__title">{results.winner.title}</p>
            <p className="winner__meta">
              {results.winner.year} · {votesWord(results.winner.votes)} · место {results.winner.position}
            </p>
          </div>
        </article>
      ) : results.status === 'closed' ? (
        <p className="notice notice--warn">
          Встреча закрыта без победителя: проголосовало {results.voters}, а нужно минимум{' '}
          {results.quorum_required}.
        </p>
      ) : (
        <p className="notice">
          Голосование идёт. Победитель определится после закрытия встречи — при равенстве голосов
          побеждает фильм, номинированный раньше.
        </p>
      )}

      {results.standings.length > 0 ? (
        <ol className="chart">
          {results.standings.map((standing, index) => (
            <li key={standing.nomination_id} className="chart__row" style={{ ['--i' as string]: index }}>
              <span className="chart__place" style={{ color: chartColor(index) }}>
                {standing.position}
              </span>
              <span className="chart__name">
                {standing.title} <i>{standing.year}</i>
              </span>
              <span className="chart__track">
                <i
                  className="chart__bar"
                  style={{
                    width: `${(standing.votes / max) * 100}%`,
                    background: chartColor(index),
                  }}
                />
              </span>
              <span className="chart__value">{standing.votes}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="notice">В программе пока нет фильмов.</p>
      )}
    </section>
  );
}