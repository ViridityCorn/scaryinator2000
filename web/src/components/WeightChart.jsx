import { useRef, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const POINT_WIDTH = 70; // pixels per measurement: bigger = more scrolling
const Y_AXIS_WIDTH = 60;
const X_AXIS_HEIGHT = 30;
const MARGIN = { top: 10, right: 20, bottom: 0, left: 0 };

function WeightChart({ events }) {
  const scrollRef = useRef(null);
  const data = events.map((event) => ({
    time: new Date(event.received_at).toLocaleTimeString("en-GB"),
    weight: event.weight_g,
  }));

  // Scroll to the newest data whenever a point is added
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [data.length]);

  if (data.length === 0) return <p>No data yet</p>;

  // Both charts must use the same Y scale, so we set it ourselves
  const maxWeight = Math.max(...data.map((d) => d.weight));
  const domain = [0, Math.max(100, Math.ceil(maxWeight / 100) * 100)];

  return (
    <div className="chart-scroll" ref={scrollRef}>
      <div
        className="chart-inner"
        style={{ width: data.length * POINT_WIDTH + Y_AXIS_WIDTH }}
      >
        {/* Fixed part: only the Y axis */}
        <div className="chart-y">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ ...MARGIN, right: 0 }}>
              <XAxis
                dataKey="time"
                height={X_AXIS_HEIGHT}
                tick={false}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={domain}
                width={Y_AXIS_WIDTH}
                stroke="var(--line)"
                tick={{ fill: "var(--text)" }}
              />
              <Line
                dataKey="weight"
                stroke="none"
                activeDot={{
                  r: 7,
                  fill: "var(--accent)",
                  stroke: "var(--text)",
                  strokeWidth: 2,
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Scrolling part: the line and the X axis */}
        <div className="chart-main">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={MARGIN}>
              <XAxis
                dataKey="time"
                tickFormatter={(value) => value.slice(0, 5)}
                height={X_AXIS_HEIGHT}
                stroke="var(--line)"
                tick={{ fill: "var(--text)" }}
              />
              <YAxis domain={domain} hide />
              <Tooltip
                cursor={{ stroke: "var(--line)" }}
                formatter={(value) => [value.toFixed(2) + " g", "Candy left"]}
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--line)",
                }}
                labelStyle={{ color: "var(--text)" }}
              />
              <Line dataKey="weight" stroke="var(--accent)" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export default WeightChart;
