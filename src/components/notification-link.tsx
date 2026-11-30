'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
export function NotificationLink() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const r = await fetch('/api/notifications', { cache: 'no-store' });
        if (r.ok) {
          const data = await r.json();
          if (active) setCount(data.count);
        }
      } catch {
        /* Retry on the next foreground poll. */
      }
    };
    void poll();
    const timer = setInterval(poll, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <Link href="/notifications">
      알림
      {count > 0 && (
        <span className="nav-badge" aria-label={`읽지 않은 알림 ${count}개`}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
