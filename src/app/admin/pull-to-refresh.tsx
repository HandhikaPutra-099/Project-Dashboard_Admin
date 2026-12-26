"use client";

import { useRouter } from "next/navigation";
import { useRef, useTransition, type ReactNode, type TouchEvent } from "react";

export function PullToRefresh({ children }: { children: ReactNode }) {
  const router = useRouter();
  const touchStartY = useRef<number | null>(null);
  const [isRefreshing, startTransition] = useTransition();

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchStartY.current = window.scrollY <= 2 ? event.touches[0]?.clientY ?? null : null;
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const startY = touchStartY.current;
    touchStartY.current = null;
    const endY = event.changedTouches[0]?.clientY;
    if (startY === null || endY === undefined || endY - startY < 72 || window.scrollY > 2) return;
    startTransition(() => router.refresh());
  }

  return (
    <div className="pull-refresh-region" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <p className="pull-refresh-status" role="status" aria-live="polite">
        {isRefreshing ? "Memuat ulang data..." : ""}
      </p>
      {children}
    </div>
  );
}
