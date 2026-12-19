import type { DisplayGrade } from "@checkoutlint/shared";

interface RadialGaugeProps {
  grade: DisplayGrade;
  score: number | null;
  size?: number;
  strokeWidth?: number;
  subtitle?: string;
}

export function getGradePalette(grade: DisplayGrade) {
  if (grade === "N/A") {
    return {
      stroke: "#6366F1",
      text: "text-indigo-300",
      bg: "bg-indigo-500/10 border-indigo-500/30",
      pill: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    };
  }
  if (grade.startsWith("A")) {
    return {
      stroke: "#10B981",
      text: "text-emerald-400",
      bg: "bg-emerald-500/10 border-emerald-500/30",
      pill: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    };
  }
  if (grade.startsWith("B")) {
    return {
      stroke: "#06B6D4",
      text: "text-cyan-400",
      bg: "bg-cyan-500/10 border-cyan-500/30",
      pill: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    };
  }
  if (grade.startsWith("C")) {
    return {
      stroke: "#F59E0B",
      text: "text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/30",
      pill: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    };
  }
  return {
    stroke: "#F43F5E",
    text: "text-rose-400",
    bg: "bg-rose-500/10 border-rose-500/30",
    pill: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };
}

export function RadialGauge({
  grade,
  score,
  size = 136,
  strokeWidth = 10,
  subtitle,
}: RadialGaugeProps) {
  const palette = getGradePalette(grade);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const normalized = score === null ? 0 : Math.max(0, Math.min(100, score));
  const dashOffset = circumference - (normalized / 100) * circumference;

  const gaugeDesc =
    score !== null
      ? `CheckoutLint protocol readiness grade ${grade} (${score} out of 100)`
      : `CheckoutLint protocol readiness grade ${grade} (${subtitle ?? "Not Evaluated"})`;

  return (
    <div className="relative inline-flex flex-col items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={gaugeDesc}
        className="-rotate-90"
      >
        <title>{gaugeDesc}</title>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1E293B"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-mono text-3xl font-bold tracking-tight tabular-nums ${palette.text}`}>
          {grade}
        </span>
        <span className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
          {score !== null ? `${score} / 100` : subtitle ?? "Not Evaluated"}
        </span>
      </div>
    </div>
  );
}
