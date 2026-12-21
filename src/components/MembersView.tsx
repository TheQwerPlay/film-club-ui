import { useMemo, useState } from 'react';
import type { ClubController } from '../hooks/useClub';
import { formatDay } from '../lib/format';
import { CheckIcon, PlusIcon, SearchIcon } from './icons';

export function MembersView({ club }: { club: ClubController }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return club.members.filter(
      (member) =>
        needle === '' ||
        member.name.toLowerCase().includes(needle) ||
        member.email.toLowerCase().includes(needle),
    );
  }, [club.members, query]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Имя — минимум 2 символа');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Введите корректный email');
      return;
    }
    const ok = await club.createMember({ name: name.trim(), email: email.trim().toLowerCase() });
    if (ok) {
      setName('');
      setEmail('');
    }
  }

  return (
    <section className="panel members">
      <div className="panel__head">
        <h2 className="panel__title">Участники клуба · {club.members.length}</h2>
        <label className="search">
          <SearchIcon />
          <input
            aria-label="Поиск участников"
            className="input input--bare"
            placeholder="Имя или email…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      <form className="form ticket" onSubmit={submit} data-testid="member-form">
        <div className="form__row">
          <label className="field">
            <span>Имя</span>
            <input
              className="input"
              value={name}
              placeholder="Аня"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Email</span>
            <input
              className="input"
              value={email}
              placeholder="anya@club.ru"
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
        </div>
        {error ? <p className="form__error">{error}</p> : null}
        <button className="btn btn--primary" type="submit" disabled={club.busy === 'member:create'}>
          <PlusIcon /> Добавить участника
        </button>
      </form>

      {club.loading ? (
        <ul className="member-grid">
          {[0, 1, 2].map((index) => (
            <li key={index} className="skeleton skeleton--card" />
          ))}
        </ul>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p className="empty__title">Пока никого нет</p>
          <p className="empty__hint">
            Добавьте участников — от их имени отдаются голоса. Или нажмите «Демо-данные» в шапке.
          </p>
        </div>
      ) : (
        <ul className="member-grid">
          {visible.map((member, index) => (
            <li
              key={member.id}
              className={`member ${club.memberId === member.id ? 'is-me' : ''}`}
              style={{ ['--i' as string]: index }}
              data-testid={`member-${member.id}`}
            >
              <span className="member__avatar" aria-hidden="true">
                {member.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="member__body">
                <p className="member__name">{member.name}</p>
                <p className="member__email">{member.email}</p>
                <p className="member__since">в клубе с {formatDay(member.created_at)}</p>
              </div>
              <div className="member__side">
                <span className={`badge ${member.is_active ? 'badge--ok' : 'badge--muted'}`}>
                  {member.is_active ? 'активен' : 'неактивен'}
                </span>
                <button
                  type="button"
                  className={`btn btn--small ${club.memberId === member.id ? 'btn--acid' : 'btn--ghost'}`}
                  onClick={() => club.selectMember(member.id)}
                >
                  {club.memberId === member.id ? <CheckIcon /> : null}
                  {club.memberId === member.id ? 'Это я' : 'Выбрать'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}