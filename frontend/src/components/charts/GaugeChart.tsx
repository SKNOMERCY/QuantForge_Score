import { RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";

export function GaugeChart({ value, max = 900 }: { value: number; max?: number }) {
  const percent = Math.max(0, Math.min(100, ((value - 300) / (max - 300)) * 100));
  const color = value >= 701 ? "#10b981" : value >= 501 ? "#f59e0b" : "#f43f5e";

  return (
    <div className="relative h-56 w-full">
      <ResponsiveContainer>
        <RadialBarChart
          data={[{ name: "score", value: percent, fill: color }]}
          startAngle={180}
          endAngle={0}
          innerRadius="72%"
          outerRadius="100%"
        >
          <RadialBar dataKey="value" cornerRadius={8} background={{ fill: "hsl(var(--muted))" }} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="absolute inset-x-0 bottom-8 text-center">
        <div className="text-5xl font-bold">{value}</div>
        <div className="text-sm text-muted-foreground">Trust Score</div>
      </div>
    </div>
  );
}
