import { useState } from 'react';
import type { ClubController } from '../hooks/useClub';
import { PlusIcon } from './icons';

export function NominationForm({ club }: { club: ClubController }) {
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('2016');
  const [director, setDirector] = useState('');
  const [duration, setDuration] = useState('116');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const maxYear = new Date().getFullYear() + 5;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (club.memberId === null) {
      setError('Выберите участника в шапке — от его имени предлагается фильм');
      return;
    }
    if (title.trim().length === 0) {
      setError('Введите название фильма');
      return;
    }
    const yearValue = Number(year);
    if (!Number.isInteger(yearValue) || yearValue < 1888 || yearValue > maxYear) {
      setError(`Год — целое число от 1888 до ${maxYear}`);
      return;
    }
    const durationValue = Number(duration);
    if (!Number.isInteger(durationValue) || durationValue <= 0 || durationValue > 1000) {
      setError('Длительность — от 1 до 1000 минут');
      return;
    }
    const ok = await club.addNomination({
      title: title.trim(),
      year: yearValue,
      director: director.trim() === '' ? null : director.trim(),
      duration_min: durationValue,
      description: description.trim() === '' ? null : description.trim(),
      proposed_by: club.memberId,
    });
    if (ok) {
      setTitle('');
      setDirector('');
      setDescription('');
    }
  }

  return (
    <form className="form form--nomination" onSubmit={submit} data-testid="nomination-form">
      <p className="form__legend">Предложить фильм</p>
      <div className="form__row form__row--wide">
        <label className="field field--grow">
          <span>Фильм</span>
          <input
            className="input"
            value={title}
            placeholder="Прибытие"
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="field field--xs">
          <span>Год</span>
          <input
            className="input"
            type="number"
            value={year}
            min={1888}
            max={maxYear}
            onChange={(event) => setYear(event.target.value)}
          />
        </label>
        <label className="field field--xs">
          <span>Длительность, мин</span>
          <input
            className="input"
            type="number"
            value={duration}
            min={1}
            max={1000}
            onChange={(event) => setDuration(event.target.value)}
          />
        </label>
      </div>
      <div className="form__row">
        <label className="field">
          <span>Режиссёр</span>
          <input
            className="input"
            value={director}
            placeholder="Дени Вильнёв"
            onChange={(event) => setDirector(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Описание</span>
          <input
            className="input"
            value={description}
            placeholder="Почему стоит посмотреть"
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
      </div>
      {error ? <p className="form__error">{error}</p> : null}
      <button className="btn btn--cyan" type="submit" disabled={club.busy === 'nomination:create'}>
        <PlusIcon /> Предложить фильм
      </button>
    </form>
  );
}