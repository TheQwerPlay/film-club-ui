import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createApi } from '../lib/api';
import { runDemo } from '../lib/demo';
import { ApiError, describeError, type Tone } from '../lib/errors';
import { chartColor, votesWord } from '../lib/format';
import {
  DEFAULT_VOTES_LIMIT,
  ledgerKey,
  normalizeServerUrl,
  readLedger,
  readMemberId,
  readServerUrl,
  readView,
  writeLedger,
  writeMemberId,
  writeServerUrl,
  writeView,
  type ViewPrefs,
  type VotesLedger,
} from '../lib/storage';
import type {
  Member,
  MemberInput,
  Meeting,
  MeetingInput,
  MeetingResults,
  Nomination,
  NominationInput,
} from '../lib/types';

export type Tab = 'meetings' | 'members' | 'guide';
export type Connection = 'checking' | 'online' | 'offline';

export interface Toast {
  id: number;
  tone: Tone;
  title: string;
  hint?: string;
  action?: { label: string; run: () => void };
}

let toastSeq = 0;

export function useClub() {
  const [serverUrl, setServerUrl] = useState<string>(readServerUrl);
  const [connection, setConnection] = useState<Connection>('checking');
  const [members, setMembers] = useState<Member[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [memberId, setMemberId] = useState<number | null>(readMemberId);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [nominations, setNominations] = useState<Nomination[]>([]);
  const [results, setResults] = useState<MeetingResults | null>(null);
  const [ledger, setLedger] = useState<VotesLedger>(readLedger);
  const [votesLimit, setVotesLimit] = useState<number>(DEFAULT_VOTES_LIMIT);
  const [view, setViewState] = useState<ViewPrefs>(readView);
  const [tab, setTab] = useState<Tab>('meetings');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [seeding, setSeeding] = useState(false);
  const [seedLog, setSeedLog] = useState<string[]>([]);

  const api = useMemo(() => createApi(serverUrl), [serverUrl]);

  const notify = useCallback((toast: Omit<Toast, 'id'>) => {
    toastSeq += 1;
    const id = toastSeq;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(
      () => setToasts((prev) => prev.filter((item) => item.id !== id)),
      toast.action ? 9000 : 5200,
    );
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => writeServerUrl(serverUrl), [serverUrl]);
  useEffect(() => writeMemberId(memberId), [memberId]);
  useEffect(() => writeView(view), [view]);
  useEffect(() => writeLedger(ledger), [ledger]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setConnection('checking');
    try {
      await api.health();
      const [people, agenda] = await Promise.all([api.listMembers(), api.listMeetings()]);
      setMembers(people);
      setMeetings(agenda);
      setConnection('online');
      setMemberId((prev) => (prev !== null && people.some((p) => p.id === prev) ? prev : null));
      setSelectedId((prev) => {
        if (prev !== null && agenda.some((m) => m.id === prev)) return prev;
        const open = agenda.find((m) => m.status === 'open');
        return (open ?? agenda[0])?.id ?? null;
      });
    } catch (error) {
      setConnection('offline');
      const described = describeError(error);
      notify({ tone: described.tone, title: described.title, hint: described.hint });
    } finally {
      setLoading(false);
    }
  }, [api, notify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (selectedId === null) {
      setNominations([]);
      setResults(null);
      return;
    }
    let alive = true;
    setDetailLoading(true);
    Promise.all([api.listNominations(selectedId), api.results(selectedId)])
      .then(([list, standings]) => {
        if (!alive) return;
        setNominations(list);
        setResults(standings);
      })
      .catch((error: unknown) => {
        if (!alive) return;
        const described = describeError(error);
        notify({ tone: described.tone, title: described.title, hint: described.hint });
      })
      .finally(() => {
        if (alive) setDetailLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [api, selectedId, notify]);

  const syncDetail = useCallback(
    async (meetingId: number) => {
      try {
        const [list, standings] = await Promise.all([
          api.listNominations(meetingId),
          api.results(meetingId),
        ]);
        setNominations(list);
        setResults(standings);
      } catch {
        /* фоновая синхронизация не должна шуметь */
      }
    },
    [api],
  );

  const perform = useCallback(
    async (key: string, task: () => Promise<void>): Promise<boolean> => {
      setBusy(key);
      try {
        await task();
        return true;
      } catch (error) {
        const described = describeError(error);
        notify({ tone: described.tone, title: described.title, hint: described.hint });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [notify],
  );

  const applyServerUrl = useCallback(
    (raw: string): boolean => {
      try {
        const normalized = normalizeServerUrl(raw);
        setServerUrl(normalized);
        setSelectedId(null);
        setDrawerOpen(false);
        notify({ tone: 'info', title: 'Адрес сохранён', hint: normalized });
        return true;
      } catch (error) {
        notify({
          tone: 'danger',
          title: 'Некорректный адрес',
          hint: error instanceof Error ? error.message : 'Пример: http://localhost:8000',
        });
        return false;
      }
    },
    [notify],
  );

  const checkConnection = useCallback(async () => {
    setConnection('checking');
    try {
      const health = await api.health();
      setConnection('online');
      notify({
        tone: 'success',
        title: 'Сервер на связи',
        hint: `status: ${health.status} · database: ${health.database}`,
      });
    } catch (error) {
      setConnection('offline');
      const described = describeError(error);
      notify({ tone: described.tone, title: described.title, hint: described.hint });
    }
  }, [api, notify]);

  const selectMember = useCallback((id: number | null) => setMemberId(id), []);

  const selectMeeting = useCallback((id: number | null) => {
    setSelectedId(id);
    setDrawerOpen(id !== null);
  }, []);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const setView = useCallback((patch: Partial<ViewPrefs>) => {
    setViewState((prev) => ({ ...prev, ...patch }));
  }, []);

  const createMember = useCallback(
    (input: MemberInput) =>
      perform('member:create', async () => {
        const member = await api.createMember(input);
        setMembers((prev) => [...prev, member]);
        setMemberId(member.id);
        notify({
          tone: 'success',
          title: `${member.name} в клубе`,
          hint: 'Участник выбран для голосования',
        });
      }),
    [api, notify, perform],
  );

  const createMeeting = useCallback(
    (input: MeetingInput) =>
      perform('meeting:create', async () => {
        const meeting = await api.createMeeting(input);
        setMeetings((prev) => [meeting, ...prev]);
        setSelectedId(meeting.id);
        setDrawerOpen(true);
        notify({
          tone: 'success',
          title: 'Встреча создана',
          hint: 'Откройте приём номинаций, чтобы участники предложили фильмы',
        });
      }),
    [api, notify, perform],
  );

  const patchMeeting = useCallback((meeting: Meeting) => {
    setMeetings((prev) => prev.map((item) => (item.id === meeting.id ? meeting : item)));
  }, []);

  const openMeeting = useCallback(
    (id: number) =>
      perform(`meeting:open:${id}`, async () => {
        patchMeeting(await api.openMeeting(id));
        await syncDetail(id);
        notify({ tone: 'success', title: 'Голосование открыто', hint: 'Участники могут предлагать фильмы' });
      }),
    [api, notify, patchMeeting, perform, syncDetail],
  );

  const closeMeeting = useCallback(
    (id: number) =>
      perform(`meeting:close:${id}`, async () => {
        const outcome = await api.closeMeeting(id);
        setResults(outcome);
        patchMeeting(await api.getMeeting(id));
        notify({
          tone: outcome.winner ? 'success' : 'warning',
          title: outcome.winner ? `Победитель: «${outcome.winner.title}»` : 'Кворум не собран',
          hint: outcome.winner
            ? `${votesWord(outcome.winner.votes)} · проголосовало ${outcome.voters}`
            : `Нужно минимум ${outcome.quorum_required} проголосовавших, сейчас ${outcome.voters}`,
        });
      }),
    [api, notify, patchMeeting, perform],
  );

  const cancelMeeting = useCallback(
    (id: number) =>
      perform(`meeting:cancel:${id}`, async () => {
        patchMeeting(await api.cancelMeeting(id));
        await syncDetail(id);
        notify({ tone: 'info', title: 'Встреча отменена' });
      }),
    [api, notify, patchMeeting, perform, syncDetail],
  );

  const addNomination = useCallback(
    (input: NominationInput) =>
      perform('nomination:create', async () => {
        if (selectedId === null) throw new Error('Сначала выберите встречу');
        const created = await api.createNomination(selectedId, input);
        setNominations((prev) => [...prev, created]);
        await syncDetail(selectedId);
        notify({ tone: 'success', title: `«${created.title}» в программе`, hint: 'Теперь за фильм можно голосовать' });
      }),
    [api, notify, perform, selectedId, syncDetail],
  );

  const removeNomination = useCallback(
    async (nomination: Nomination) => {
      const meetingId = nomination.meeting_id;
      setNominations((prev) => prev.filter((item) => item.id !== nomination.id));
      const ok = await perform(`nomination:delete:${nomination.id}`, async () => {
        await api.deleteNomination(nomination.id);
        await syncDetail(meetingId);
      });
      if (!ok) {
        setNominations((prev) =>
          prev.some((item) => item.id === nomination.id) ? prev : [...prev, nomination],
        );
        return;
      }
      notify({
        tone: 'info',
        title: `«${nomination.title}» снят с программы`,
        action: {
          label: 'Вернуть',
          run: () => {
            void perform('nomination:restore', async () => {
              const restored = await api.createNomination(meetingId, {
                title: nomination.title,
                year: nomination.year,
                director: nomination.director,
                duration_min: nomination.duration_min,
                description: nomination.description,
                proposed_by: nomination.proposed_by,
              });
              setNominations((prev) => [...prev, restored]);
              await syncDetail(meetingId);
              notify({ tone: 'success', title: `«${restored.title}» возвращён в программу` });
            });
          },
        },
      });
    },
    [api, notify, perform, syncDetail],
  );

  const currentKey = selectedId !== null && memberId !== null ? ledgerKey(selectedId, memberId) : null;
  const myVotes = useMemo(
    () => (currentKey ? (ledger[currentKey] ?? []) : []),
    [currentKey, ledger],
  );

  const setMine = useCallback(
    (key: string, nominationId: number, mine: boolean) => {
      setLedger((prev) => {
        const list = prev[key] ?? [];
        const next = mine
          ? Array.from(new Set([...list, nominationId]))
          : list.filter((id) => id !== nominationId);
        return { ...prev, [key]: next };
      });
    },
    [],
  );

  const bumpCount = useCallback((nominationId: number, delta: number) => {
    setNominations((prev) =>
      prev.map((item) =>
        item.id === nominationId
          ? { ...item, votes_count: Math.max(0, item.votes_count + delta) }
          : item,
      ),
    );
  }, []);

  const toggleVote = useCallback(
    async (nomination: Nomination) => {
      if (selectedId === null || memberId === null || currentKey === null) {
        notify({
          tone: 'warning',
          title: 'Выберите участника',
          hint: 'Голос отдаётся от имени участника клуба — выберите себя в шапке.',
        });
        return;
      }
      const meeting = meetings.find((item) => item.id === selectedId);
      if (meeting && meeting.status !== 'open') {
        notify({ tone: 'warning', title: 'Голосование закрыто', hint: 'Встреча не в статусе «идёт».' });
        return;
      }

      const key = currentKey;
      const wasMine = (ledger[key] ?? []).includes(nomination.id);
      const delta = wasMine ? -1 : 1;

      bumpCount(nomination.id, delta);
      setMine(key, nomination.id, !wasMine);
      setBusy(`vote:${nomination.id}`);

      try {
        if (wasMine) {
          await api.revokeVote(nomination.id, memberId);
          notify({
            tone: 'info',
            title: 'Голос отозван',
            hint: `«${nomination.title}»`,
            action: {
              label: 'Вернуть голос',
              run: () => {
                void toggleRef.current?.(nomination);
              },
            },
          });
        } else {
          const receipt = await api.castVote(nomination.id, memberId);
          setVotesLimit(receipt.votes_limit);
          notify({
            tone: 'success',
            title: `Голос за «${nomination.title}»`,
            hint: `Использовано ${receipt.votes_used} из ${receipt.votes_limit}`,
          });
        }
        const standings = await api.results(selectedId);
        setResults(standings);
      } catch (error) {
        bumpCount(nomination.id, -delta);
        setMine(key, nomination.id, wasMine);
        if (error instanceof ApiError && error.code === 'vote_not_found') {
          setMine(key, nomination.id, false);
        }
        if (error instanceof ApiError && error.code === 'already_voted') {
          setMine(key, nomination.id, true);
        }
        const described = describeError(error);
        notify({ tone: described.tone, title: described.title, hint: described.hint });
        await syncDetail(selectedId);
      } finally {
        setBusy(null);
      }
    },
    [api, bumpCount, currentKey, ledger, meetings, memberId, notify, selectedId, setMine, syncDetail],
  );

  const toggleRef = useRef<typeof toggleVote | null>(null);
  useEffect(() => {
    toggleRef.current = toggleVote;
  }, [toggleVote]);

  const seedDemo = useCallback(async () => {
    setSeeding(true);
    setSeedLog([]);
    try {
      const outcome = await runDemo(api, (message) => setSeedLog((prev) => [...prev, message]));
      await refresh();
      setSelectedId(outcome.openMeetingId);
      setTab('meetings');
      notify({
        tone: 'success',
        title: 'Демо-данные загружены',
        hint: 'Открытая встреча с голосами и закрытая с победителем',
      });
    } catch (error) {
      const described = describeError(error);
      notify({ tone: described.tone, title: described.title, hint: described.hint });
    } finally {
      setSeeding(false);
    }
  }, [api, notify, refresh]);

  const exportResults = useCallback(() => {
    if (!results) {
      notify({ tone: 'warning', title: 'Нет данных для экспорта' });
      return;
    }
    const meeting = meetings.find((item) => item.id === results.meeting_id);
    const rows: (string | number)[][] = [
      ['Место', 'Фильм', 'Год', 'Голоса'],
      ...results.standings.map((s) => [s.position, s.title, s.year, s.votes]),
      [],
      ['Проголосовало', results.voters],
      ['Кворум', results.quorum_required],
      ['Кворум собран', results.quorum_reached ? 'да' : 'нет'],
      ['Победитель', results.winner?.title ?? '—'],
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');

    if (typeof URL.createObjectURL !== 'function') {
      notify({ tone: 'warning', title: 'Экспорт недоступен в этом окружении' });
      return;
    }
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `film-club-meeting-${results.meeting_id}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify({ tone: 'success', title: 'Итоги выгружены', hint: meeting?.title });
  }, [meetings, notify, results]);

  const selectedMeeting = useMemo(
    () => meetings.find((item) => item.id === selectedId) ?? null,
    [meetings, selectedId],
  );
  const currentMember = useMemo(
    () => members.find((item) => item.id === memberId) ?? null,
    [memberId, members],
  );

  const stats = useMemo(() => {
    const open = meetings.filter((m) => m.status === 'open').length;
    const closed = meetings.filter((m) => m.status === 'closed').length;
    return { members: members.length, meetings: meetings.length, open, closed };
  }, [meetings, members]);

  return {
    api,
    serverUrl,
    applyServerUrl,
    connection,
    checkConnection,
    members,
    meetings,
    memberId,
    currentMember,
    selectMember,
    tab,
    setTab,
    view,
    setView,
    selectedId,
    selectedMeeting,
    selectMeeting,
    drawerOpen,
    closeDrawer,
    nominations,
    results,
    loading,
    detailLoading,
    busy,
    myVotes,
    votesUsed: myVotes.length,
    votesLimit,
    refresh,
    createMember,
    createMeeting,
    openMeeting,
    closeMeeting,
    cancelMeeting,
    addNomination,
    removeNomination,
    toggleVote,
    seedDemo,
    seeding,
    seedLog,
    toasts,
    notify,
    dismissToast,
    exportResults,
    stats,
    chartColor,
  };
}

export type ClubController = ReturnType<typeof useClub>;