"use client";

import { useRef, useState, type ReactNode, type TouchEvent } from "react";

export function DismissibleNotice({
  children,
}: {
  children: ReactNode;
}) {
  const [visible, setVisible] = useState(true);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    if (Math.abs(touch.clientX - start.x) >= 80 && Math.abs(touch.clientY - start.y) <= 40) {
      setVisible(false);
    }
  }

  if (!visible) return null;

  return (
    <div
      className="notice notice-success dismissible-notice"
      role="status"
      aria-live="polite"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <span>{children}</span>
      <button
        className="button button-secondary"
        type="button"
        aria-label="Tutup pemberitahuan"
        onClick={() => setVisible(false)}
      >
        Tutup
      </button>
    </div>
  );
}
