"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "./gsap";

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
  const closing = useRef(false);
  const pathname = usePathname();
  const { contextSafe } = useGSAP({ scope: dialogRef });

  const openWithMotion = contextSafe(() => {
    const dialog = dialogRef.current;
    const content = dialog?.querySelector(".action-sheet-content");
    if (!dialog || !content) return;

    closing.current = false;
    dialog.showModal();
    gsap.killTweensOf(content);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      content,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.18, ease: "power1.out" },
    );
  });

  const closeWithMotion = contextSafe(() => {
    const dialog = dialogRef.current;
    const content = dialog?.querySelector(".action-sheet-content");
    if (!dialog?.open || !content || closing.current) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.close();
      return;
    }

    closing.current = true;
    gsap.to(content, {
      opacity: 0,
      y: 6,
      duration: 0.12,
      ease: "power1.in",
      onComplete: () => dialog.close(),
    });
  });

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !dialogRef.current?.open) return;
      event.preventDefault();
      closeWithMotion();
    }

    document.addEventListener("keydown", handleEscape, true);
    return () => document.removeEventListener("keydown", handleEscape, true);
  }, [closeWithMotion]);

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
        onClick={openWithMotion}
      >
        {trigger}
      </button>
      <dialog
        ref={dialogRef}
        id={dialogId}
        className="action-sheet"
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          closeWithMotion();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            closeWithMotion();
          }
        }}
        onClose={() => {
          closing.current = false;
          const content = dialogRef.current?.querySelector(".action-sheet-content");
          if (content) gsap.set(content, { opacity: 1, y: 0 });
        }}
        onClick={(event) => {
          if (
            event.target === event.currentTarget ||
            (event.target instanceof Element && event.target.closest("a[href]"))
          ) {
            closeWithMotion();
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
              onClick={closeWithMotion}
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
