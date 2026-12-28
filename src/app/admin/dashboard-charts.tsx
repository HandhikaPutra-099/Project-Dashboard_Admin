"use client";

import { useRef, type RefObject } from "react";
import { gsap, useGSAP } from "./gsap";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function useScrollReveal(section: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const element = section.current;
      if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      gsap.fromTo(
        element,
        { autoAlpha: 0, y: 8 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.32,
          ease: "power1.out",
          scrollTrigger: { trigger: element, start: "top 88%", once: true },
        },
      );
    },
    { scope: section },
  );
}

type StockTotals = {
  available: number;
  reserved: number;
  borrowed: number;
  damaged: number;
};

type HandoverMonth = {
  month: string;
  handovers: number;
};

const stockColors = [
  "var(--color-success)",
  "var(--color-secondary-600)",
  "var(--color-primary-700)",
  "var(--color-danger)",
];

export function StockDistributionChart({ totals }: { totals: StockTotals }) {
  const section = useRef<HTMLElement>(null);
  useScrollReveal(section);
  const data = [
    { label: "Tersedia", value: totals.available },
    { label: "Dipesan", value: totals.reserved },
    { label: "Dipinjam", value: totals.borrowed },
    { label: "Rusak", value: totals.damaged },
  ];
  const physicalTotal = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <section ref={section} className="surface dashboard-chart" aria-labelledby="stock-chart-heading">
      <div className="section-heading">
        <div>
          <h2 id="stock-chart-heading">Komposisi stok</h2>
          <p className="muted">Jumlah unit fisik berdasarkan status saat ini.</p>
        </div>
      </div>
      {physicalTotal === 0 ? (
        <p className="muted chart-empty">Belum ada stok inventaris aktif untuk ditampilkan.</p>
      ) : (
        <>
          <div className="chart-plot" aria-hidden="true">
            <ResponsiveContainer width="100%" height={176}>
              <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--color-neutral-200)" />
                <XAxis type="number" allowDecimals={false} hide />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={72}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--color-neutral-700)", fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: "var(--color-primary-50)" }}
                  formatter={(value) => [`${Number(value ?? 0)} unit`, "Jumlah"]}
                />
                <Bar dataKey="value" barSize={18} radius={[0, 4, 4, 0]}>
                  {data.map((item, index) => (
                    <Cell key={item.label} fill={stockColors[index]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="chart-values" aria-label="Jumlah unit per status">
            {data.map((item, index) => (
              <li key={item.label}>
                <span className="chart-key">
                  <span className="chart-swatch" style={{ backgroundColor: stockColors[index] }} aria-hidden="true" />
                  {item.label}
                </span>
                <strong>{item.value} unit</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function formatMonth(value: string): string {
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", { month: "short" }).format(new Date(year, month - 1, 15));
}

export function HandoverTrendChart({ months }: { months: HandoverMonth[] }) {
  const section = useRef<HTMLElement>(null);
  useScrollReveal(section);
  const data = months.map((item) => ({
    ...item,
    label: formatMonth(item.month),
    fullLabel: new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(
      new Date(Number(item.month.slice(0, 4)), Number(item.month.slice(5, 7)) - 1, 15),
    ),
  }));
  const hasHandovers = data.some((item) => item.handovers > 0);

  return (
    <section ref={section} className="surface dashboard-chart" aria-labelledby="handover-chart-heading">
      <div className="section-heading">
        <div>
          <h2 id="handover-chart-heading">Serah terima per bulan</h2>
          <p className="muted">Jumlah transaksi yang benar-benar diserahkan, 12 bulan terakhir.</p>
        </div>
      </div>
      {!hasHandovers ? (
        <p className="muted chart-empty">Belum ada serah terima tercatat dalam 12 bulan terakhir.</p>
      ) : (
        <>
          <div className="chart-plot chart-plot-trend" aria-hidden="true">
            <ResponsiveContainer width="100%" height={188}>
              <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="var(--color-neutral-200)" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--color-neutral-700)", fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--color-neutral-600)", fontSize: 11 }}
                  width={32}
                />
                <Tooltip
                  cursor={{ fill: "var(--color-primary-50)" }}
                  labelFormatter={(_, payload) => payload[0]?.payload.fullLabel ?? ""}
                  formatter={(value) => [`${Number(value ?? 0)} transaksi`, "Serah terima"]}
                />
                <Bar dataKey="handovers" fill="var(--color-primary-500)" barSize={16} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="sr-only" aria-label="Jumlah serah terima per bulan">
            {data.map((item) => <li key={item.month}>{item.fullLabel}: {item.handovers} transaksi</li>)}
          </ul>
        </>
      )}
    </section>
  );
}
