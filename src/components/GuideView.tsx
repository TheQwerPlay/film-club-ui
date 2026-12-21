import { messageForCode } from '../lib/errors';
import { STORAGE_KEYS } from '../lib/storage';

const RULES: { code: string; text: string }[] = [
  { code: 'R1', text: 'Голосовать можно только во встрече со статусом «идёт голосование».' },
  { code: 'R2', text: 'После дедлайна голоса не принимаются.' },
  { code: 'R3', text: 'Не более трёх голосов на участника на одну встречу.' },
  { code: 'R4', text: 'За один фильм — один голос от участника.' },
  { code: 'R5', text: 'Голосует и предлагает фильмы только активный участник.' },
  { code: 'R6', text: 'Отозвать голос можно, пока голосование открыто.' },
  { code: 'R7', text: 'Дубликат фильма (название без учёта регистра + год) запрещён.' },
  { code: 'R8', text: 'Номинацию, за которую уже голосовали, снять нельзя.' },
  { code: 'R9', text: 'При равенстве голосов побеждает фильм, номинированный раньше.' },
  { code: 'R10', text: 'Кворум — минимум два разных проголосовавших, иначе победителя нет.' },
  { code: 'R11', text: 'Закрыть можно только открытую встречу, повторно — нельзя.' },
  { code: 'R12', text: 'Дедлайн раньше показа, год от 1888 до текущего + 5, длительность больше нуля.' },
  { code: 'R13', text: 'Номинировать фильм можно только в открытую встречу.' },
  { code: 'R14', text: 'Номинировать фильм можно только до дедлайна.' },
];

const CODES = [
  'vote_limit_exceeded',
  'already_voted',
  'voting_deadline_passed',
  'meeting_not_open',
  'nomination_duplicate',
  'nomination_has_votes',
  'member_inactive',
  'validation_error',
];

export function GuideView() {
  return (
    <section className="panel guide">
      <div className="panel__head">
        <h2 className="panel__title">Как это работает</h2>
      </div>

      <div className="guide__grid">
        <article className="guide__card">
          <h3 className="section-title">Сценарий за минуту</h3>
          <ol className="steps-list">
            <li>Запустите сервер контейнером и укажите его адрес в шапке.</li>
            <li>Выберите себя в списке «Кто я» или добавьте участника.</li>
            <li>Создайте встречу и нажмите «Открыть голосование».</li>
            <li>Предложите фильмы и отдайте до трёх голосов.</li>
            <li>Закройте встречу — появится победитель, рейтинг и кворум.</li>
          </ol>
        </article>

        <article className="guide__card">
          <h3 className="section-title">Что хранится в браузере</h3>
          <ul className="kv">
            <li>
              <code>{STORAGE_KEYS.serverUrl}</code>
              <span>адрес сервера — переживает перезагрузку страницы</span>
            </li>
            <li>
              <code>{STORAGE_KEYS.memberId}</code>
              <span>выбранный участник</span>
            </li>
            <li>
              <code>{STORAGE_KEYS.view}</code>
              <span>сохранённый вид: фильтр и сортировки</span>
            </li>
            <li>
              <code>{STORAGE_KEYS.votes}</code>
              <span>журнал своих голосов: сервер не отдаёт, кто за что голосовал</span>
            </li>
          </ul>
        </article>

        <article className="guide__card guide__card--wide">
          <h3 className="section-title">Правила клуба</h3>
          <ul className="rules">
            {RULES.map((rule) => (
              <li key={rule.code}>
                <b>{rule.code}</b>
                <span>{rule.text}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="guide__card guide__card--wide">
          <h3 className="section-title">Ответы сервера на нарушения</h3>
          <ul className="codes">
            {CODES.map((code) => (
              <li key={code}>
                <code>{code}</code>
                <span>{messageForCode(code)}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="guide__card guide__card--wide">
          <h3 className="section-title">Если сервер недоступен</h3>
          <ul className="steps-list">
            <li>
              Проверьте контейнер: <code>docker run --rm -p 8000:8000 ghcr.io/theqwerplay/film-club-voting:latest</code>
            </li>
            <li>
              Откройте <code>/health</code> — должно вернуть <code>{'{"status":"ok"}'}</code>.
            </li>
            <li>Разрешите браузеру доступ к локальной сети, если он спросит.</li>
            <li>
              Локальный просмотр собранной версии: <code>npm run preview</code> и адрес{' '}
              <code>http://localhost:8000</code>.
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
}