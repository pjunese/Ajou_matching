'use client';
import { useEffect, useRef, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function LiveSearchForm({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const composing = useRef(false);
  const [pending, startTransition] = useTransition();
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => cancel, []);
  useEffect(() => {
    const input = form.current?.elements.namedItem(
      'q',
    ) as HTMLInputElement | null;
    if (input && document.activeElement !== input)
      input.value = params.get('q') || '';
  }, [params]);
  function search() {
    cancel();
    if (!form.current || composing.current) return;
    const query = new URLSearchParams();
    new FormData(form.current).forEach((value, key) => {
      if (typeof value === 'string' && value) query.set(key, value);
    });
    startTransition(() =>
      router.replace(`${pathname}?${query}`, { scroll: false }),
    );
  }
  function schedule() {
    cancel();
    if (!composing.current) timer.current = setTimeout(search, 300);
  }
  return (
    <form
      ref={form}
      className={className}
      role="search"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        search();
      }}
      onChange={(event) => {
        if (
          event.target instanceof HTMLInputElement &&
          event.target.name === 'q'
        )
          schedule();
      }}
      onCompositionStart={() => {
        composing.current = true;
        cancel();
      }}
      onCompositionEnd={() => {
        composing.current = false;
        schedule();
      }}
    >
      {children}
      <span className="sr-only" role="status">
        {pending ? '검색 결과를 불러오는 중입니다.' : ''}
      </span>
    </form>
  );
}
