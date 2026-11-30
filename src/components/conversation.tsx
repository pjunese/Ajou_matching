'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from './actions';
import { connectionStates, type ConnectionRecord } from '@/lib/matching-types';
interface ConversationData {
  connection: ConnectionRecord;
  readThrough: string;
  messages: {
    id: string;
    sender_id: string;
    body: string;
    created_at: string;
  }[];
  blocked: boolean;
  blockedByMe: boolean;
}
export function Conversation({
  initial,
  userId,
}: {
  initial: ConversationData;
  userId: string;
}) {
  const [data, setData] = useState(initial),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(true),
    [notice, setNotice] = useState('');
  const [report, setReport] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const id = initial.connection.id;
  const refresh = useCallback(
    async (afterMutation = false) => {
      if (inFlight.current) {
        if (!afterMutation) return inFlight.current;
        // A pre-mutation poll must finish before fetching the new state.
        await inFlight.current.catch(() => {});
      }
      const request = (async () => {
        const res = await fetch(`/api/connections/${id}`, {
          cache: 'no-store',
        });
        const next = await res.json();
        if (!res.ok) throw new Error(next.error);
        setData(next);
        if (document.visibilityState === 'visible')
          await api(`connections/${id}`, 'PATCH', {
            action: 'read',
            readThrough: next.readThrough,
          });
      })();
      inFlight.current = request;
      try {
        await request;
      } finally {
        if (inFlight.current === request) inFlight.current = null;
      }
    },
    [id],
  );
  useEffect(() => {
    setBusy(false);
    let active = true;
    const tick = () => {
      if (document.visibilityState === 'visible')
        refresh().catch((e) => {
          if (active) setError(e.message);
        });
    };
    tick();
    const timer = setInterval(tick, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [refresh]);
  const c = data.connection,
    owner = userId === c.owner_id,
    recipient = c.kind === 'application' ? owner : !owner;
  async function action(action: string) {
    setBusy(true);
    setError('');
    try {
      await api(`connections/${id}`, 'PATCH', { action });
      await refresh(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function moderate(action: string, reason?: string) {
    setBusy(true);
    setError('');
    try {
      await api(`connections/${id}/moderation`, 'POST', { action, reason });
      setNotice(
        action === 'report'
          ? '신고가 저장되었습니다. 운영자 검토 기능은 준비 중입니다.'
          : action === 'block'
            ? '상대를 차단했습니다.'
            : '차단을 해제했습니다.',
      );
      setReport(false);
      await refresh(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="conversation-layout">
      <section className="panel conversation-main">
        <div className="conversation-heading">
          <h2>{owner ? c.candidate_name : c.owner_name}님과의 대화</h2>
          <span className="status">{connectionStates[c.status]}</span>
        </div>
        <Link
          className="conversation-post"
          href={`/recruitments/${c.recruitment_id}`}
        >
          {c.project_title} · {c.role} →
        </Link>
        <div className="initial-message">
          <strong>{c.kind === 'application' ? '지원' : '제안'} 메시지</strong>
          <p>{c.message}</p>
        </div>
        <div className="messages" aria-label="대화 메시지" aria-live="polite">
          {data.messages.length === 0 ? (
            <p className="helper">
              {c.status === 'pending'
                ? '상대가 수락하면 메시지를 보낼 수 있어요.'
                : '아직 메시지가 없어요. 먼저 인사해보세요.'}
            </p>
          ) : (
            data.messages.map((m) => (
              <div
                key={m.id}
                className={`message ${m.sender_id === userId ? 'mine' : ''}`}
              >
                <p>{m.body}</p>
                <small>
                  {new Date(
                    new Date(m.created_at).getTime() + 9 * 60 * 60 * 1000,
                  )
                    .toISOString()
                    .slice(5, 16)
                    .replace('T', ' ')}
                  {m.sender_id === userId &&
                  (owner ? c.candidate_read_at : c.owner_read_at) &&
                  new Date(
                    (owner ? c.candidate_read_at : c.owner_read_at)!,
                  ).getTime() >= new Date(m.created_at).getTime()
                    ? ' · 읽음'
                    : ''}
                </small>
              </div>
            ))
          )}
        </div>
        <p className="helper">최근 메시지 최대 200개 · 5초마다 자동 갱신</p>
        {data.blocked ? (
          <p className="form-error">
            차단된 상대와는 메시지를 주고받을 수 없습니다.
          </p>
        ) : (
          ['accepted', 'joined'].includes(c.status) && (
            <form
              className="message-compose"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const body = String(new FormData(form).get('body') || '');
                setBusy(true);
                setError('');
                try {
                  await api(`connections/${id}/messages`, 'POST', { body });
                  form.reset();
                  await refresh(true);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                메시지
                <textarea
                  name="body"
                  required
                  maxLength={2000}
                  rows={3}
                  placeholder="함께할 역할과 일정을 이야기해보세요."
                />
              </label>
              <button className="button" disabled={busy}>
                보내기
              </button>
            </form>
          )
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="form-success">
            {notice}
          </p>
        )}
      </section>
      <aside className="panel conversation-aside">
        <h2>지원·합류 관리</h2>
        <p className="helper">
          대화 수락과 팀 합류는 별도입니다. 양쪽이 합류 의사를 확인해야 팀원으로
          확정됩니다.
        </p>
        <div className="stack">
          {c.status === 'pending' &&
            (recipient ? (
              <>
                <button
                  disabled={busy || data.blocked}
                  className="button"
                  onClick={() => action('accept')}
                >
                  수락하고 대화하기
                </button>
                <button
                  disabled={busy}
                  className="button secondary"
                  onClick={() => action('reject')}
                >
                  거절하기
                </button>
              </>
            ) : (
              <button
                disabled={busy}
                className="button secondary"
                onClick={() => action('withdraw')}
              >
                {c.kind === 'application' ? '지원 취소' : '제안 철회'}
              </button>
            ))}
          {c.status === 'accepted' && (
            <>
              <p>
                모집자: {c.owner_confirmed ? '확인 완료' : '확인 대기'}
                <br />
                후보: {c.candidate_confirmed ? '확인 완료' : '확인 대기'}
              </p>
              <button
                disabled={
                  busy ||
                  data.blocked ||
                  (owner ? c.owner_confirmed : c.candidate_confirmed)
                }
                className="button"
                onClick={() => {
                  if (
                    window.confirm(
                      '역할과 일정을 협의하셨나요? 양쪽이 확인하면 팀 합류가 확정됩니다.',
                    )
                  )
                    action('confirm');
                }}
              >
                팀 합류 확인
              </button>
              <button
                disabled={busy}
                className="button secondary"
                onClick={() => {
                  if (window.confirm('대화를 종료하고 요청을 취소할까요?'))
                    action('withdraw');
                }}
              >
                참여 요청 취소
              </button>
            </>
          )}
          {c.status === 'joined' && (
            <>
              <p className="form-success">팀 합류가 확정되었습니다.</p>
              <button
                disabled={busy}
                className="button secondary"
                onClick={() => {
                  if (
                    window.confirm(
                      '프로젝트 참여를 종료할까요? 기존 대화는 보관되고 자동 재모집은 하지 않습니다.',
                    )
                  )
                    action('leave');
                }}
              >
                {owner ? '팀원 참여 종료' : '팀에서 나가기'}
              </button>
            </>
          )}
        </div>
        <hr />
        <div className="stack">
          <button
            className="text-button"
            disabled={busy}
            onClick={() => {
              if (data.blockedByMe) moderate('unblock');
              else if (
                window.confirm('이 상대의 지원·제안·메시지를 차단할까요?')
              )
                moderate('block');
            }}
          >
            {data.blockedByMe ? '차단 해제' : '상대 차단'}
          </button>
          <button className="text-button" onClick={() => setReport(!report)}>
            신고하기
          </button>
        </div>
        {report && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              moderate(
                'report',
                String(new FormData(e.currentTarget).get('reason') || ''),
              );
            }}
          >
            <label>
              신고 사유
              <textarea name="reason" minLength={5} maxLength={1000} required />
            </label>
            <button className="button small" disabled={busy}>
              신고 접수
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
