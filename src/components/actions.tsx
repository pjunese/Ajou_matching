'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export async function api(path: string, method = 'POST', body?: unknown) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || '다시 시도해주세요.');
  return result;
}
export function ActionButton({
  path,
  body,
  children,
  redirect,
  className = 'button',
}: {
  path: string;
  body?: unknown;
  children: React.ReactNode;
  redirect?: string;
  className?: string;
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const router = useRouter();
  return (
    <>
      <button
        className={className}
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError('');
          try {
            await api(path, 'POST', body);
            if (redirect) {
              // Auth changes must refresh the shared layout with the new cookie.
              window.location.assign(redirect);
              return;
            }
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? '처리 중…' : children}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
export function StatusButton({
  id,
  status,
}: {
  id: string;
  status: 'open' | 'closed';
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const router = useRouter();
  return (
    <>
      <button
        className="button secondary small"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          try {
            await api(`recruitments/${id}`, 'PATCH', {
              status: status === 'open' ? 'closed' : 'open',
            });
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setPending(false);
          }
        }}
      >
        {pending
          ? '변경 중…'
          : status === 'open'
            ? '모집 마감하기'
            : '다시 모집하기'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
