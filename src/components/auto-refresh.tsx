'use client';
import { useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
export function AutoRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => {
    const timer = setInterval(() => {
      if (!pending && document.visibilityState === 'visible')
        start(() => router.refresh());
    }, 10000);
    return () => clearInterval(timer);
  }, [router, pending]);
  return null;
}
