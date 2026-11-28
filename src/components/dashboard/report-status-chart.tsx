"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function ReportStatusChart({data}:{data:Array<{name:string;count:number}>}){
  return (
    <div className="chart-frame h-80 rounded-2xl p-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
          <CartesianGrid stroke="#e9eef3" strokeDasharray="4 5" vertical={false} />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#718096" }} />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#718096" }} />
          <Tooltip
            cursor={{ fill: "rgba(40, 100, 125, .06)" }}
            contentStyle={{ border: "1px solid #e3eaf0", borderRadius: 12, boxShadow: "0 12px 30px rgba(16, 32, 51, .12)" }}
          />
          <Bar dataKey="count" fill="var(--portal-accent, #248b91)" radius={[7, 7, 2, 2]} maxBarSize={56} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
