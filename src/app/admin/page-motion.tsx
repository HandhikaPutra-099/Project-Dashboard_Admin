"use client";

import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { gsap, useGSAP } from "./gsap";

export function PageMotion({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return <PageMotionScope key={pathname}>{children}</PageMotionScope>;
}

function PageMotionScope({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = container.current;
      if (!root) return;

      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.timeline({ defaults: { duration: 0.26, ease: "power1.out" } }).fromTo(
          root,
          { autoAlpha: 0 },
          { autoAlpha: 1 },
        );
      });

      return () => media.revert();
    },
    { scope: container },
  );

  return <div ref={container} className="motion-scope">{children}</div>;
}
