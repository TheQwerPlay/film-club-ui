import { useEffect } from 'react';
import { GuideView } from './components/GuideView';
import { MeetingDetail } from './components/MeetingDetail';
import { MeetingsList } from './components/MeetingsList';
import { MembersView } from './components/MembersView';
import { Toasts } from './components/Toasts';
import { TopBar } from './components/TopBar';
import { useClub } from './hooks/useClub';
import { plural } from './lib/format';

export function App() {
  const club = useClub();
  const { closeDrawer } = club;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeDrawer();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeDrawer]);

  return (
    <div className="app">
      <div className="backdrop" aria-hidden="true">
        <span className="backdrop__aurora" />
        <span className="backdrop__beam" />
        <span className="backdrop__grain" />
      </div>

      <TopBar club={club} />

      <main className="main">
        <section className="marquee">
          <div className="marquee__text">
            <p className="marquee__eyebrow">Сезон киноклуба · зал «Аврора»</p>
            <h1 className="marquee__title">
              Выбираем фильм <span>вместе</span>
            </h1>
            <p className="marquee__lead">
              Предложите картину, отдайте до трёх голосов и следите за рейтингом в реальном времени.
              Победителя определяет клуб — при равенстве решает время номинации.
            </p>
          </div>
          <dl className="marquee__stats">
            <div>
              <dt>{club.stats.members}</dt>
              <dd>{plural(club.stats.members, ['участник', 'участника', 'участников'])}</dd>
            </div>
            <div>
              <dt>{club.stats.open}</dt>
              <dd>открытых голосований</dd>
            </div>
            <div>
              <dt>{club.stats.closed}</dt>
              <dd>закрытых встреч</dd>
            </div>
            <div>
              <dt>{club.votesLimit - club.votesUsed}</dt>
              <dd>голосов у вас осталось</dd>
            </div>
          </dl>
        </section>

        {club.tab === 'meetings' ? (
          <div className={`workspace ${club.drawerOpen ? 'is-drawer-open' : ''}`}>
            <MeetingsList club={club} />
            <MeetingDetail club={club} />
            <button
              type="button"
              className="scrim"
              aria-label="Закрыть панель встречи"
              onClick={closeDrawer}
            />
          </div>
        ) : null}

        {club.tab === 'members' ? <MembersView club={club} /> : null}
        {club.tab === 'guide' ? <GuideView /> : null}
      </main>

      <footer className="footer">
        <span>Киноклуб · интерфейс к серверному API ЛР6</span>
        <span className="footer__keys">
          <kbd>Esc</kbd> закрыть панель · данные сервера: {club.serverUrl}
        </span>
      </footer>

      <Toasts club={club} />
    </div>
  );
}