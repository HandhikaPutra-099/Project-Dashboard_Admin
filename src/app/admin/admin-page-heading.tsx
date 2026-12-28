"use client";

import { useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "./gsap";

export function AdminPageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  const container = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = container.current;
      if (!root) return;

      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const timeline = gsap.timeline({ defaults: { duration: 0.26, ease: "power1.out" } });
        const heading = root.querySelector("h1");
        const descriptionElement = root.querySelector(".page-heading-description");
        const toolbar = root.querySelector(".page-heading-actions");

        if (heading) timeline.fromTo(heading, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0 });
        if (descriptionElement) {
          timeline.fromTo(descriptionElement, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0 }, "-=0.16");
        }
        if (toolbar) timeline.fromTo(toolbar, { autoAlpha: 0 }, { autoAlpha: 1 }, "-=0.14");
      });

      return () => media.revert();
    },
    { scope: container },
  );

  return (
    <header ref={container} className="page-heading">
      <div>
        <p className="muted">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="muted page-heading-description">{description}</p>
      </div>
      {actions && <div className="page-heading-actions">{actions}</div>}
    </header>
  );
}
