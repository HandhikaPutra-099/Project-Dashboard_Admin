"use client";

import Link from "next/link";
import { useRef } from "react";
import { gsap, useGSAP } from "./gsap";

type Metric = {
  label: string;
  value: number;
  note: string;
  href: string;
  priority?: boolean;
  warning?: boolean;
};

export function DashboardMetrics({ metrics }: { metrics: Metric[] }) {
  const container = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = container.current;
      if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const anchors = Array.from(root.children);
      const counters = root.querySelectorAll<HTMLElement>("[data-counter-target]");
      const timeline = gsap.timeline();

      if (anchors.length) {
        timeline.fromTo(
          anchors,
          { autoAlpha: 0, y: 6 },
          { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.045, ease: "power1.out" },
        );
      }

      const formatter = new Intl.NumberFormat("id-ID");
      counters.forEach((element) => {
        const target = Number(element.dataset.counterTarget);
        if (!Number.isFinite(target)) return;

        const counter = { value: 0 };
        element.textContent = "0";
        timeline.to(
          counter,
          {
            value: target,
            duration: 0.55,
            ease: "power1.out",
            onUpdate: () => {
              element.textContent = formatter.format(Math.round(counter.value));
            },
          },
          "<",
        );
      });
    },
    { scope: container },
  );

  return (
    <section ref={container} className="summary-grid" aria-label="Ringkasan operasional">
      {metrics.map((metric) => (
        <Link
          className={[
            "summary-card",
            metric.priority ? "summary-card-priority" : "",
            metric.warning ? "summary-card-warning" : "",
          ].filter(Boolean).join(" ")}
          href={metric.href}
          key={metric.label}
        >
          <span>{metric.label}</span>
          <strong>
            <span aria-hidden="true" data-counter-target={metric.value}>{metric.value}</span>
            <span className="sr-only">{metric.value}</span>
          </strong>
          <span className="summary-note">{metric.note}</span>
        </Link>
      ))}
    </section>
  );
}
