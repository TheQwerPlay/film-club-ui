import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../src/lib/storage';
import { getDb } from './mocks/db';
import { renderApp, storageValue } from './helpers';

describe('интерфейс киноклуба', () => {
  it('показывает афишу, участников и связь с сервером', async () => {
    await renderApp();
    expect(screen.getByTestId('connection')).toHaveTextContent('Сервер на связи');
    expect(screen.getByTestId('meeting-2')).toHaveTextContent('Ретро-вечер');
    expect(screen.getByLabelText('Кто я')).toBeInTheDocument();
    expect(screen.getByText('Выбираем фильм')).toBeInTheDocument();
  });

  it('открывает встречу и показывает её программу с голосами', async () => {
    await renderApp();
    const card = screen.getByTestId('nomination-1');
    expect(within(card).getByText('Прибытие')).toBeInTheDocument();
    expect(screen.getByTestId('count-1')).toHaveTextContent('2');
    expect(screen.getByTestId('results')).toHaveTextContent('голосов всего');
  });

  it('просит выбрать участника, если голосовать некому', async () => {
    const user = await renderApp();
    const card = screen.getByTestId('nomination-2');
    await user.click(within(card).getByRole('button', { name: 'Голосовать' }));
    expect(await screen.findByText('Выберите участника')).toBeInTheDocument();
    expect(screen.getByTestId('count-2')).toHaveTextContent('1');
  });

  it('отдаёт голос, обновляет счётчик и запоминает его в журнале', async () => {
    const user = await renderApp();
    await user.selectOptions(screen.getByLabelText('Кто я'), '1');

    const card = screen.getByTestId('nomination-2');
    await user.click(within(card).getByRole('button', { name: 'Голосовать' }));

    await waitFor(() => expect(screen.getByTestId('count-2')).toHaveTextContent('2'));
    expect(await screen.findByText(/Голос за «Дюна»/)).toBeInTheDocument();
    expect(
      within(screen.getByTestId('nomination-2')).getByRole('button', { name: /Ваш голос/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(JSON.parse(storageValue(STORAGE_KEYS.votes) ?? '{}')['1:1']).toContain(2);
  });

  it('отзывает голос и предлагает вернуть его', async () => {
    const user = await renderApp();
    await user.selectOptions(screen.getByLabelText('Кто я'), '1');

    const card = screen.getByTestId('nomination-3');
    await user.click(within(card).getByRole('button', { name: 'Голосовать' }));
    await waitFor(() => expect(screen.getByTestId('count-3')).toHaveTextContent('1'));

    await user.click(
      within(screen.getByTestId('nomination-3')).getByRole('button', { name: /Ваш голос/ }),
    );
    await waitFor(() => expect(screen.getByTestId('count-3')).toHaveTextContent('0'));
    expect(await screen.findByRole('button', { name: 'Вернуть голос' })).toBeInTheDocument();
  });

  it('показывает понятное сообщение при исчерпанном лимите', async () => {
    const user = await renderApp();
    await user.selectOptions(screen.getByLabelText('Кто я'), '1');

    for (const id of [2, 3]) {
      const card = screen.getByTestId(`nomination-${id}`);
      await user.click(within(card).getByRole('button', { name: 'Голосовать' }));
      await waitFor(() =>
        expect(within(card).getByRole('button', { name: /Ваш голос/ })).toBeInTheDocument(),
      );
    }

    await user.type(screen.getByLabelText('Фильм'), 'Интерстеллар');
    await user.click(screen.getByRole('button', { name: 'Предложить фильм' }));

    await waitFor(() =>
      expect(
        within(screen.getByTestId('nominations')).getByText('Интерстеллар'),
      ).toBeInTheDocument(),
    );
    const created = within(screen.getByTestId('nominations'))
      .getByText('Интерстеллар')
      .closest('li') as HTMLElement;

    await user.click(within(created).getByRole('button', { name: 'Голосовать' }));
    expect(await screen.findByText('Лимит голосов исчерпан')).toBeInTheDocument();
  });

  it('сохраняет адрес сервера и нормализует ввод', async () => {
    const user = await renderApp();
    const input = screen.getByLabelText('Адрес сервера');
    await user.clear(input);
    await user.type(input, 'localhost:9000');
    await user.click(screen.getByRole('button', { name: 'Подключить' }));

    await waitFor(() => expect(storageValue(STORAGE_KEYS.serverUrl)).toBe('http://localhost:9000'));
    expect(await screen.findByText('Адрес сохранён')).toBeInTheDocument();
  });

  it('отклоняет некорректный адрес', async () => {
    const user = await renderApp();
    const input = screen.getByLabelText('Адрес сервера');
    await user.clear(input);
    await user.type(input, 'ftp://club');
    await user.click(screen.getByRole('button', { name: 'Подключить' }));
    expect(await screen.findByText('Некорректный адрес')).toBeInTheDocument();
  });

  it('фильтрует афишу по статусу и ищет по названию', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: /^Закрытые/ }));
    expect(screen.queryByTestId('meeting-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('meeting-2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Все/ }));
    await user.type(screen.getByLabelText('Поиск встреч'), 'нуар');
    expect(screen.getByTestId('meeting-3')).toBeInTheDocument();
    expect(screen.queryByTestId('meeting-2')).not.toBeInTheDocument();
  });

  it('показывает победителя закрытой встречи', async () => {
    const user = await renderApp();
    await user.click(screen.getByTestId('meeting-2'));
    const winner = await screen.findByTestId('winner');
    expect(winner).toHaveTextContent('Бегущий по лезвию');
    expect(screen.getByTestId('results')).toHaveTextContent('кворум собран');
  });

  it('создаёт встречу и открывает голосование', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Новая встреча' }));
    await user.type(screen.getByLabelText('Название встречи'), 'Ночь короткого метра');
    await user.click(screen.getByRole('button', { name: 'Создать встречу' }));

    expect(await screen.findByText('Встреча создана')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Открыть голосование' }));
    expect(await screen.findByText('Голосование открыто')).toBeInTheDocument();
    expect(screen.getByTestId('meeting-detail')).toHaveTextContent('идёт голосование');
  });

  it('регистрирует участника и делает его текущим', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Участники' }));
    await user.type(screen.getByLabelText('Имя'), 'Дана');
    await user.type(screen.getByLabelText('Email'), 'dana@club.ru');
    await user.click(screen.getByRole('button', { name: 'Добавить участника' }));

    expect(await screen.findByText('Дана в клубе')).toBeInTheDocument();
    const dana = getDb().members.find((member) => member.email === 'dana@club.ru');
    if (!dana) throw new Error('участник не создан');
    await waitFor(() => expect(screen.getByLabelText('Кто я')).toHaveValue(String(dana.id)));
    expect(storageValue(STORAGE_KEYS.memberId)).toBe(String(dana.id));
  });

  it('наполняет сервер демо-данными по кнопке', async () => {
    const user = await renderApp();
    await user.click(screen.getByRole('button', { name: 'Демо-данные' }));
    expect(
      await screen.findByText('Демо-данные загружены', {}, { timeout: 12000 }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('meeting-detail')).toHaveTextContent('Пятничный показ');
  });

  it('снимает номинацию без голосов и возвращает её по кнопке «Вернуть»', async () => {
    const user = await renderApp();
    await user.selectOptions(screen.getByLabelText('Кто я'), '1');
    await user.type(screen.getByLabelText('Фильм'), 'Метрополис');
    await user.click(screen.getByRole('button', { name: 'Предложить фильм' }));

    await waitFor(() =>
      expect(
        within(screen.getByTestId('nominations')).getByText('Метрополис'),
      ).toBeInTheDocument(),
    );
    const card = within(screen.getByTestId('nominations'))
      .getByText('Метрополис')
      .closest('li') as HTMLElement;

    await user.click(within(card).getByRole('button', { name: 'Снять' }));
    await waitFor(() =>
      expect(
        within(screen.getByTestId('nominations')).queryByText('Метрополис'),
      ).not.toBeInTheDocument(),
    );

    await user.click(await screen.findByRole('button', { name: 'Вернуть' }));
    await waitFor(() =>
      expect(
        within(screen.getByTestId('nominations')).getByText('Метрополис'),
      ).toBeInTheDocument(),
    );
  });
});