"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import styles from "./DailyTrafficChart.module.css";

type DailyPoint = { day: string; views: number; visitors: number };

const WIDTH = 760;
const HEIGHT = 260;
const MARGIN = { top: 16, right: 40, bottom: 30, left: 44 };
const PLOT_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;

const VIEWS_COLOR = "#e0a338";
const VISITORS_COLOR = "#3a6ea5";

// Échelle « ronde » à pas entier (on compte des vues) : évite les graduations
// fractionnaires qui, arrondies, donneraient des doublons (0, 1, 1, 2…).
function niceScale(max: number) {
  if (max <= 0) return { max: 4, step: 1 };
  const rawStep = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = Math.max(1, niceNorm * mag);
  return { max: Math.ceil(max / step) * step, step };
}

type Bucket = "hour" | "day" | "week" | "month";
type Granularity = "day" | "week" | "month";
type ChartMode = "line" | "bar";

const TITLES: Record<Bucket, string> = {
  hour: "Trafic par heure (UTC)",
  day: "Trafic quotidien",
  week: "Trafic hebdomadaire",
  month: "Trafic mensuel",
};

const GRANULARITY_OPTIONS: { value: Granularity; label: string }[] = [
  { value: "day", label: "Jour" },
  { value: "week", label: "Semaine" },
  { value: "month", label: "Mois" },
];

// Lundi (UTC) de la semaine d'un jour 'YYYY-MM-DD'.
function weekStart(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

// Regroupe la série quotidienne par semaine ou par mois (visiteurs additifs : le
// hash visiteur change chaque jour).
function regroup(daily: DailyPoint[], granularity: Granularity): DailyPoint[] {
  if (granularity === "day") return daily;
  const keyOf =
    granularity === "week" ? weekStart : (d: string) => d.slice(0, 7);
  const out: DailyPoint[] = [];
  for (const p of daily) {
    const key = keyOf(p.day);
    const last = out[out.length - 1];
    if (last?.day === key) {
      last.views += p.views;
      last.visitors += p.visitors;
    } else {
      out.push({ day: key, views: p.views, visitors: p.visitors });
    }
  }
  return out;
}

const MODE_STORAGE_KEY = "utm-admin-stats-chart";

// Choix courbe / barres mémorisé dans localStorage (courbe côté serveur).
const modeListeners = new Set<() => void>();
function subscribeMode(cb: () => void) {
  modeListeners.add(cb);
  return () => modeListeners.delete(cb);
}
function readMode(): ChartMode {
  return window.localStorage.getItem(MODE_STORAGE_KEY) === "bar"
    ? "bar"
    : "line";
}
function writeMode(m: ChartMode) {
  window.localStorage.setItem(MODE_STORAGE_KEY, m);
  modeListeners.forEach((cb) => cb());
}

function formatDate(day: string, opts: Intl.DateTimeFormatOptions) {
  return new Date(day).toLocaleDateString("fr-FR", {
    ...opts,
    timeZone: "UTC",
  });
}

// Libellé court (axe) et long (infobulle) selon la granularité.
function formatKey(key: string, bucket: Bucket, long: boolean) {
  switch (bucket) {
    case "hour":
      return long ? `${key}h – ${key}h59` : `${key}h`;
    case "day":
      return long
        ? formatDate(key, { weekday: "short", day: "2-digit", month: "long" })
        : formatDate(key, { day: "2-digit", month: "2-digit" });
    case "week":
      return long
        ? `Semaine du ${formatDate(key, { day: "numeric", month: "long" })}`
        : formatDate(key, { day: "2-digit", month: "2-digit" });
    case "month":
      return long
        ? formatDate(`${key}-01`, { month: "long", year: "numeric" })
        : formatDate(`${key}-01`, { month: "short", year: "2-digit" });
  }
}

export default function DailyTrafficChart({
  daily: rawDaily,
  bucket: rawBucket = "day",
}: {
  daily: DailyPoint[];
  // Granularité des données reçues : par heure (aujourd'hui) ou par jour.
  bucket?: "hour" | "day";
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  // Jour par défaut ; semaine / mois regroupent la série quotidienne côté client.
  const [granularity, setGranularity] = useState<Granularity>("day");
  const bucket: Bucket = rawBucket === "hour" ? "hour" : granularity;
  const daily = useMemo(
    () => (rawBucket === "hour" ? rawDaily : regroup(rawDaily, granularity)),
    [rawDaily, rawBucket, granularity],
  );
  const mode = useSyncExternalStore(
    subscribeMode,
    readMode,
    () => "line" as const,
  );
  const changeMode = writeMode;

  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [pointer, setPointer] = useState<{
    x: number;
    y: number;
    wrapWidth: number;
  } | null>(null);

  const n = daily.length;

  const isBar = mode === "bar";
  const band = PLOT_WIDTH / Math.max(1, n);
  const barWidth = Math.max(1, Math.min(band * 0.72, 48));

  const { xAt, yAt, viewsPath, visitorsPath, ticks, labelIndices } =
    useMemo(() => {
      const dataMax = Math.max(
        1,
        ...daily.map((d) => Math.max(d.views, d.visitors)),
      );
      const { max, step: tickStep } = niceScale(dataMax);

      // Courbe : points aux extrémités du tracé. Barres : centre de chaque bande.
      const xAt = (i: number) =>
        isBar
          ? MARGIN.left + (i + 0.5) * (PLOT_WIDTH / Math.max(1, n))
          : n <= 1
            ? MARGIN.left + PLOT_WIDTH / 2
            : MARGIN.left + (i / (n - 1)) * PLOT_WIDTH;
      const yAt = (v: number) =>
        MARGIN.top + PLOT_HEIGHT - (v / max) * PLOT_HEIGHT;

      const toPath = (key: "views" | "visitors") =>
        daily
          .map(
            (d, i) =>
              `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(d[key]).toFixed(1)}`,
          )
          .join(" ");

      const ticks = Array.from(
        { length: Math.round(max / tickStep) + 1 },
        (_, i) => i * tickStep,
      );

      // Une étiquette tous les `step` points, plus la dernière ; celle qui la précède
      // est retirée si les deux se chevaucheraient.
      const step = Math.max(1, Math.ceil(n / 6));
      const labelIndices = daily.map((_, i) => i).filter((i) => i % step === 0);
      if (labelIndices[labelIndices.length - 1] !== n - 1 && n > 0) {
        if (
          n - 1 - labelIndices[labelIndices.length - 1] < step * 0.6 &&
          labelIndices.length > 1
        )
          labelIndices.pop();
        labelIndices.push(n - 1);
      }

      return {
        max,
        xAt,
        yAt,
        viewsPath: toPath("views"),
        visitorsPath: toPath("visitors"),
        ticks,
        labelIndices,
      };
    }, [daily, n, isBar]);

  const header = (
    <div className={styles.header}>
      <div className={styles.title}>{TITLES[bucket]}</div>
      {rawBucket === "day" && rawDaily.length > 0 && (
        <div
          className={styles.modeToggle}
          role="group"
          aria-label="Regrouper par"
        >
          {GRANULARITY_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              className={
                granularity === o.value
                  ? `${styles.modeButton} ${styles.modeActive}`
                  : styles.modeButton
              }
              aria-pressed={granularity === o.value}
              onClick={() => {
                setGranularity(o.value);
                setHoverIndex(null);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {n > 0 && (
        <div
          className={styles.modeToggle}
          role="group"
          aria-label="Type de graphique"
        >
          {(
            [
              { value: "line", label: "Courbe" },
              { value: "bar", label: "Barres" },
            ] as const
          ).map((o) => (
            <button
              key={o.value}
              type="button"
              className={
                mode === o.value
                  ? `${styles.modeButton} ${styles.modeActive}`
                  : styles.modeButton
              }
              aria-pressed={mode === o.value}
              onClick={() => changeMode(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  if (n === 0) {
    return (
      <div>
        {header}
        <p className={styles.empty}>Aucune donnée pour le moment.</p>
      </div>
    );
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const ratio = (relX - MARGIN.left) / PLOT_WIDTH;
    const index = Math.min(
      n - 1,
      Math.max(0, isBar ? Math.floor(ratio * n) : Math.round(ratio * (n - 1))),
    );
    setHoverIndex(index);
    setPointer({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      wrapWidth: rect.width,
    });
  };

  const handlePointerLeave = () => {
    setHoverIndex(null);
    setPointer(null);
  };

  const hovered = hoverIndex !== null ? daily[hoverIndex] : null;

  const lastViewsY = yAt(daily[n - 1].views);
  const lastVisitorsY = yAt(daily[n - 1].visitors);
  const endLabelsCollide = Math.abs(lastViewsY - lastVisitorsY) < 16;

  const tooltipLeft = pointer ? (pointer.x / pointer.wrapWidth) * 100 : 0;
  const flipTooltip = tooltipLeft > 65;

  const baseline = yAt(0);

  return (
    <div>
      {header}
      <div
        ref={wrapRef}
        className={styles.chartWrap}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className={styles.svg}
          preserveAspectRatio="none"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={MARGIN.left}
                x2={WIDTH - MARGIN.right}
                y1={yAt(t)}
                y2={yAt(t)}
                className={styles.gridline}
              />
              <text
                x={MARGIN.left - 8}
                y={yAt(t)}
                className={styles.axisTick}
                textAnchor="end"
                dominantBaseline="middle"
              >
                {t.toLocaleString("fr-FR")}
              </text>
            </g>
          ))}

          {labelIndices.map((i) => (
            <text
              key={daily[i].day}
              x={xAt(i)}
              y={HEIGHT - MARGIN.bottom + 18}
              className={styles.axisTick}
              textAnchor="middle"
            >
              {formatKey(daily[i].day, bucket, false)}
            </text>
          ))}

          {hoverIndex !== null &&
            (isBar ? (
              <rect
                x={xAt(hoverIndex) - band / 2}
                y={MARGIN.top}
                width={band}
                height={PLOT_HEIGHT}
                className={styles.hoverBand}
              />
            ) : (
              <line
                x1={xAt(hoverIndex)}
                x2={xAt(hoverIndex)}
                y1={MARGIN.top}
                y2={HEIGHT - MARGIN.bottom}
                className={styles.crosshair}
              />
            ))}

          {isBar ? (
            // Visiteurs ≤ vues : la barre des visiteurs se superpose à celle des vues.
            daily.map((d, i) => (
              <g key={d.day}>
                <rect
                  x={xAt(i) - barWidth / 2}
                  y={yAt(d.views)}
                  width={barWidth}
                  height={baseline - yAt(d.views)}
                  fill={VIEWS_COLOR}
                  rx={Math.min(2, barWidth / 4)}
                />
                <rect
                  x={xAt(i) - barWidth / 2}
                  y={yAt(d.visitors)}
                  width={barWidth}
                  height={baseline - yAt(d.visitors)}
                  fill={VISITORS_COLOR}
                  rx={Math.min(2, barWidth / 4)}
                />
              </g>
            ))
          ) : (
            <>
              <path
                d={visitorsPath}
                fill="none"
                stroke={VISITORS_COLOR}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d={viewsPath}
                fill="none"
                stroke={VIEWS_COLOR}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              <circle
                cx={xAt(n - 1)}
                cy={lastVisitorsY}
                r={4}
                fill={VISITORS_COLOR}
                stroke="#fffdf8"
                strokeWidth={2}
              />
              <circle
                cx={xAt(n - 1)}
                cy={lastViewsY}
                r={4}
                fill={VIEWS_COLOR}
                stroke="#fffdf8"
                strokeWidth={2}
              />

              {!endLabelsCollide && (
                <>
                  <text
                    x={xAt(n - 1) + 8}
                    y={lastViewsY}
                    className={styles.endLabel}
                    dominantBaseline="middle"
                  >
                    {daily[n - 1].views.toLocaleString("fr-FR")}
                  </text>
                  <text
                    x={xAt(n - 1) + 8}
                    y={lastVisitorsY}
                    className={styles.endLabel}
                    dominantBaseline="middle"
                  >
                    {daily[n - 1].visitors.toLocaleString("fr-FR")}
                  </text>
                </>
              )}
            </>
          )}

          {!isBar && hoverIndex !== null && (
            <>
              <circle
                cx={xAt(hoverIndex)}
                cy={yAt(daily[hoverIndex].views)}
                r={4}
                fill={VIEWS_COLOR}
                stroke="#fffdf8"
                strokeWidth={2}
              />
              <circle
                cx={xAt(hoverIndex)}
                cy={yAt(daily[hoverIndex].visitors)}
                r={4}
                fill={VISITORS_COLOR}
                stroke="#fffdf8"
                strokeWidth={2}
              />
            </>
          )}
        </svg>

        {hovered && pointer && (
          <div
            className={styles.tooltip}
            style={{
              left: flipTooltip ? undefined : pointer.x + 12,
              right: flipTooltip
                ? pointer.wrapWidth - pointer.x + 12
                : undefined,
              top: Math.max(0, pointer.y - 44),
            }}
          >
            <div className={styles.tooltipDate}>
              {formatKey(hovered.day, bucket, true)}
            </div>
            <div className={styles.tooltipRow}>
              <span
                className={
                  isBar
                    ? `${styles.tooltipKey} ${styles.legendKeyBar}`
                    : styles.tooltipKey
                }
                style={{ background: VIEWS_COLOR }}
              />
              <span className={styles.tooltipValue}>
                {hovered.views.toLocaleString("fr-FR")}
              </span>
              <span className={styles.tooltipLabel}>vues</span>
            </div>
            <div className={styles.tooltipRow}>
              <span
                className={
                  isBar
                    ? `${styles.tooltipKey} ${styles.legendKeyBar}`
                    : styles.tooltipKey
                }
                style={{ background: VISITORS_COLOR }}
              />
              <span className={styles.tooltipValue}>
                {hovered.visitors.toLocaleString("fr-FR")}
              </span>
              <span className={styles.tooltipLabel}>visiteurs</span>
            </div>
          </div>
        )}
      </div>

      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span
            className={
              isBar
                ? `${styles.legendKey} ${styles.legendKeyBar}`
                : styles.legendKey
            }
            style={{ background: VIEWS_COLOR }}
          />
          Vues
        </span>
        <span className={styles.legendItem}>
          <span
            className={
              isBar
                ? `${styles.legendKey} ${styles.legendKeyBar}`
                : styles.legendKey
            }
            style={{ background: VISITORS_COLOR }}
          />
          Visiteurs uniques
        </span>
      </div>
    </div>
  );
}
