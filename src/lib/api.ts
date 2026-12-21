import { ApiError } from './errors';
import type {
  Health,
  Member,
  MemberInput,
  Meeting,
  MeetingInput,
  MeetingResults,
  MeetingStatus,
  Nomination,
  NominationInput,
  VoteReceipt,
} from './types';

const TIMEOUT_MS = 10_000;

interface ErrorEnvelope {
  error?: { code?: string; message?: string; details?: unknown };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Нативный таймаут сигнала доступен в браузере и Node; иначе страховка через гонку промисов. */
function timeoutSignal(): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(TIMEOUT_MS);
  }
  return undefined;
}

export function createApi(baseUrl: string) {
  const root = baseUrl.replace(/\/+$/, '');

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const guard = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new ApiError('timeout', 'Сервер не ответил вовремя')),
        TIMEOUT_MS + 250,
      );
    });

    let response: Response;
    try {
      response = await Promise.race([
        fetch(`${root}${path}`, {
          method,
          headers:
            body === undefined
              ? { Accept: 'application/json' }
              : { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: timeoutSignal(),
        }),
        guard,
      ]);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
        throw new ApiError('timeout', 'Сервер не ответил вовремя');
      }
      throw new ApiError('network_error', 'Не удалось соединиться с сервером');
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }

    if (response.status === 204) return undefined as T;

    const text = await response.text();
    const payload = text ? parseJson(text) : null;

    if (!response.ok) {
      const envelope = payload as ErrorEnvelope | null;
      throw new ApiError(
        envelope?.error?.code ?? 'http_error',
        envelope?.error?.message ?? `HTTP ${response.status}`,
        response.status,
        envelope?.error?.details ?? null,
      );
    }
    return payload as T;
  }

  return {
    baseUrl: root,
    health: () => request<Health>('GET', '/health'),

    listMembers: (activeOnly = false) =>
      request<Member[]>('GET', `/api/members${activeOnly ? '?active_only=true' : ''}`),
    createMember: (input: MemberInput) => request<Member>('POST', '/api/members', input),

    listMeetings: (status?: MeetingStatus) =>
      request<Meeting[]>('GET', `/api/meetings${status ? `?status=${status}` : ''}`),
    getMeeting: (id: number) => request<Meeting>('GET', `/api/meetings/${id}`),
    createMeeting: (input: MeetingInput) => request<Meeting>('POST', '/api/meetings', input),
    openMeeting: (id: number) => request<Meeting>('POST', `/api/meetings/${id}/open`),
    closeMeeting: (id: number) => request<MeetingResults>('POST', `/api/meetings/${id}/close`),
    cancelMeeting: (id: number) => request<Meeting>('POST', `/api/meetings/${id}/cancel`),
    results: (id: number) => request<MeetingResults>('GET', `/api/meetings/${id}/results`),

    listNominations: (meetingId: number) =>
      request<Nomination[]>('GET', `/api/meetings/${meetingId}/nominations`),
    createNomination: (meetingId: number, input: NominationInput) =>
      request<Nomination>('POST', `/api/meetings/${meetingId}/nominations`, input),
    deleteNomination: (id: number) => request<void>('DELETE', `/api/nominations/${id}`),

    castVote: (nominationId: number, memberId: number) =>
      request<VoteReceipt>('POST', `/api/nominations/${nominationId}/votes`, { member_id: memberId }),
    revokeVote: (nominationId: number, memberId: number) =>
      request<void>('DELETE', `/api/nominations/${nominationId}/votes/${memberId}`),
  };
}

export type ClubApi = ReturnType<typeof createApi>;