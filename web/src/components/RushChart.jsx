import { useRef, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// Minutes in each block
const BUCKET_MINUTES = 15;
const POINT_WIDTH = 50;
const Y_AXIS_WIDTH = 60;
const X_AXIS_HEIGHT = 30;
const MARGIN = { top: 10, right: 20, bottom: 0, left: 0 };

function toMinutes(timestamp) {
  const [hours, minutes] = timestamp.split(":").map(Number);
  return hours * 60 + minutes;
}

function toLabel(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function RushChart({ events }) {
  const scrollRef = useRef(null);

  const taken = events.filter((event) => event.type === "taken");

  const counts = taken.reduce((result, event) => {
    const start =
      Math.floor(toMinutes(event.timestamp) / BUCKET_MINUTES) * BUCKET_MINUTES;
    result[start] = (result[start] || 0) + 1;
    return result;
  }, {});

  const starts = Object.keys(counts).map(Number);
  const data = [];
  if (starts.length > 0) {
    const first = Math.min(...starts);
    const last = Math.max(...starts);
    for (let start = first; start <= last; start += BUCKET_MINUTES) {
      data.push({ bucket: toLabel(start), count: counts[start] || 0 });
    }
  }

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.srollLeft = scrollRef.current.scrollWidth;
    }
  }, [data.length]);

  if (taken.length === 0) return <p>No rush data yet</p>;

  const domain = [0, Math.max(...data.map((d) => d.count))];

  return (
    <div className="chart-scroll" ref={scrollRef}>
      <div
        className="chart-inner"
        style={{ width: data.length * POINT_WIDTH + Y_AXIS_WIDTH }}
      >
        <div className="chart-y">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ ...MARGIN, right: 0 }}>
              <XAxis
                dataKey="bucket"
                height={X_AXIS_HEIGHT}
                tick={false}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={domain}
                allowDecimals={false}
                width={Y_AXIS_WIDTH}
                stroke="var(--line)"
                tick={{ fill: "var(--text)" }}
              />
              <Bar dataKey="count" fill="none" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-main">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={MARGIN}>
              <XAxis
                dataKey="bucket"
                height={X_AXIS_HEIGHT}
                stroke="var(--line)"
                tick={{ fill: "var(--text)" }}
              />
              <YAxis domain={domain} allowDecimals={false} hide />
              <Tooltip
                cursor={{ fill: "var(--line-soft)", fillOpacity: 0.6 }}
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--line)",
                }}
                labelStyle={{ color: "var(--text)" }}
              />
              <Bar dataKey="count" fill="var(--accent)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export default RushChart;
