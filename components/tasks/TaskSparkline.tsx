"use client";

import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

type TaskSparklineProps = {
  data: number[];
  color: string;
  id: string;
};

/** Tiny trend line for KPI cards — deterministic demo curves */
export function TaskSparkline({ data, color, id }: TaskSparklineProps) {
  const pts = data.map((v, i) => ({ i, v }));
  const gid = `spark-${id}`.replace(/[^a-zA-Z0-9-_]/g, "");
  return (
    <div className="h-9 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={pts} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="i" hide />
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gid})`}
            isAnimationActive
            animationDuration={600}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
