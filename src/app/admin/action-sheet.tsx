"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function ActionSheet({
  trigger,
  title,
  children,
  className,
  triggerAriaCurrent,
  triggerAriaLabel,
}: {
  trigger: string;
  title: string;
  children: ReactNode;
  className?: string;
  triggerAriaCurrent?: "page";
  triggerAriaLabel?: string;
}) {
  const dialogId = useId();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (dialogRef.current?.open) dialogRef.current.close();
  }, [pathname]);

  return (
    <>
      <button
        className={className ?? "button button-secondary"}
        type="button"
        aria-label={triggerAriaLabel}
        aria-haspopup="dialog"
        aria-controls={dialogId}
        aria-current={triggerAriaCurrent}
        onClick={() => dialogRef.current?.showModal()}
      >
        {trigger}
      </button>
      <dialog
        ref={dialogRef}
        id={dialogId}
        className="action-sheet"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (
            event.target === event.currentTarget ||
            (event.target instanceof Element && event.target.closest("a[href]"))
          ) {
            dialogRef.current?.close();
          }
        }}
      >
        <div className="action-sheet-content">
          <header className="action-sheet-header">
            <h2 id={titleId}>{title}</h2>
            <button
              className="button button-secondary action-sheet-close"
              type="button"
              aria-label={`Tutup ${title}`}
              onClick={() => dialogRef.current?.close()}
            >
              Tutup
            </button>
          </header>
          <div className="action-sheet-body">{children}</div>
        </div>
      </dialog>
    </>
  );
}
