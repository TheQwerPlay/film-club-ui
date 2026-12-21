export type Tone = 'success' | 'danger' | 'warning' | 'info';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: unknown;

  constructor(code: string, message: string, status = 0, details: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface ErrorDescription {
  title: string;
  hint: string;
  tone: Tone;
}

const CATALOG: Record<string, ErrorDescription> = {
  network_error: {
    title: 'Сервер недоступен',
    hint: 'Запустите контейнер сервера и проверьте адрес. Браузер может спросить разрешение на доступ к локальной сети.',
    tone: 'danger',
  },
  timeout: {
    title: 'Сервер не ответил вовремя',
    hint: 'Проверьте, что контейнер запущен и порт опубликован: -p 8000:8000.',
    tone: 'danger',
  },
  http_error: {
    title: 'Сервер вернул ошибку',
    hint: 'Подробности — в ответе сервера.',
    tone: 'danger',
  },
  not_found: {
    title: 'Не найдено',
    hint: 'Обновите список: возможно, запись уже удалена.',
    tone: 'warning',
  },
  validation_error: {
    title: 'Проверьте поля формы',
    hint: 'Дедлайн должен быть раньше показа, год — от 1888 до текущего + 5, длительность больше нуля.',
    tone: 'warning',
  },
  member_exists: {
    title: 'Такой участник уже есть',
    hint: 'Email зарегистрирован. Выберите участника в списке вместо повторной регистрации.',
    tone: 'warning',
  },
  member_inactive: {
    title: 'Участник неактивен',
    hint: 'Неактивный участник не может голосовать и предлагать фильмы.',
    tone: 'warning',
  },
  meeting_not_draft: {
    title: 'Встреча уже не черновик',
    hint: 'Открыть голосование можно только для встречи в статусе «черновик».',
    tone: 'warning',
  },
  meeting_not_open: {
    title: 'Голосование закрыто',
    hint: 'Действие доступно только пока встреча открыта.',
    tone: 'warning',
  },
  meeting_not_cancellable: {
    title: 'Встречу нельзя отменить',
    hint: 'Завершённую или уже отменённую встречу отменить нельзя.',
    tone: 'warning',
  },
  voting_deadline_passed: {
    title: 'Срок голосования истёк',
    hint: 'Дедлайн прошёл. Организатор может закрыть встречу и подвести итог.',
    tone: 'warning',
  },
  nomination_duplicate: {
    title: 'Фильм уже предложен',
    hint: 'На этой встрече уже есть такой фильм (название и год совпадают).',
    tone: 'warning',
  },
  nomination_has_votes: {
    title: 'За фильм уже голосуют',
    hint: 'Номинацию с голосами удалить нельзя — сначала участники должны отозвать голоса.',
    tone: 'warning',
  },
  already_voted: {
    title: 'Голос уже отдан',
    hint: 'За один фильм можно проголосовать только один раз.',
    tone: 'info',
  },
  vote_limit_exceeded: {
    title: 'Лимит голосов исчерпан',
    hint: 'На одну встречу участник отдаёт не более трёх голосов. Отозвите голос за другой фильм.',
    tone: 'warning',
  },
  vote_not_found: {
    title: 'Голос не найден',
    hint: 'Похоже, голос уже был отозван. Список обновлён.',
    tone: 'info',
  },
};

export function describeError(error: unknown): ErrorDescription {
  if (error instanceof ApiError) {
    const known = CATALOG[error.code];
    if (known) return known;
    return { title: error.message || 'Ошибка сервера', hint: `Код: ${error.code}`, tone: 'danger' };
  }
  if (error instanceof Error) {
    return { title: error.message, hint: 'Непредвиденная ошибка интерфейса.', tone: 'danger' };
  }
  return { title: 'Неизвестная ошибка', hint: 'Попробуйте обновить данные.', tone: 'danger' };
}

export function messageForCode(code: string): string {
  return CATALOG[code]?.title ?? code;
}