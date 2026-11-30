'use client';
import { useEffect, useState } from 'react';
import { remainingSeats, type RecruitmentRole } from '@/lib/types';
import { api } from './actions';
export function ConnectionForm({
  postId,
  roles,
  candidateId,
}: {
  postId: string;
  roles: RecruitmentRole[];
  candidateId?: string;
}) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const label = candidateId ? '합류 제안하기' : '지원하기';
  if (!open)
    return (
      <button
        disabled={!ready}
        className="button full"
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
    );
  return (
    <form
      className="connection-form"
      onSubmit={async (event) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        setBusy(true);
        setError('');
        try {
          const result = await api('connections', 'POST', {
            recruitment_id: postId,
            candidate_id: candidateId,
            role_id: f.get('role_id'),
            kind: candidateId ? 'invitation' : 'application',
            message: f.get('message'),
          });
          window.location.assign(`/connections/${result.id}`);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {candidateId ? '제안 역할' : '지원 역할'}
        <select
          name="role_id"
          required
          defaultValue={
            roles.filter((r) => remainingSeats(r) > 0).length === 1
              ? roles.find((r) => remainingSeats(r) > 0)?.id
              : ''
          }
        >
          <option value="" disabled>
            역할 선택
          </option>
          {roles.map((r) => (
            <option key={r.id} value={r.id} disabled={remainingSeats(r) <= 0}>
              {r.name} ·{' '}
              {remainingSeats(r) > 0
                ? `${remainingSeats(r)}자리 남음`
                : '충원 완료'}
            </option>
          ))}
        </select>
      </label>
      <label>
        {candidateId ? '함께하고 싶은 이유' : '지원 메시지'}
        <textarea
          name="message"
          required
          minLength={5}
          maxLength={2000}
          rows={4}
          placeholder="관심 있는 점과 함께할 수 있는 역할을 알려주세요."
        />
      </label>
      <p className="helper">
        상대가 수락하면 대화를 시작합니다. 팀 합류는 대화 후 양쪽이 따로
        확인합니다.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="inline-actions">
        <button disabled={busy} className="button small">
          {busy ? '전송 중…' : label}
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => setOpen(false)}
        >
          닫기
        </button>
      </div>
    </form>
  );
}
