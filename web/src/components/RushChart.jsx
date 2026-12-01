import { BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

function toBucket(timestamp) {
  const [hours, minutes] = timestamp.split(":");
  const start = Math.floor(minutes / 15) * 15;
  return `${hours}:${String(start).padStart(2, "0")}`;
}

function RushChart({ events }) {
  const counts = events.reduce((result, event) => {
    const bucket = toBucket(event.timestamp);
    result[bucket] = (result[bucket] || 0) + 1;
    return result;
  }, {});

  const data = Object.entries(counts).map(([bucket, count]) => ({
    bucket,
    count,
  }));

  return (
    <BarChart width={500} height={300} data={data}>
      <XAxis dataKey="bucket" />
      <YAxis allowDecimals={false} />
      <Tooltip />
      <Bar dataKey="count" />
    </BarChart>
  );
}

export default RushChart;
