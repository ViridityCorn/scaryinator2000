import { BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

// Minutes in each block
const BUCKET_MINUTES = 15;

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
  const taken = events.filter((event) => event.type === "taken");

  if (taken.length === 0) return <p>No rush data yet</p>;

  const counts = taken.reduce((result, event) => {
    const start =
      Math.floor(toMinutes(event.timestamp) / BUCKET_MINUTES) * BUCKET_MINUTES;
    result[start] = (result[start] || 0) + 1;
    return result;
  }, {});

  const starts = Object.keys(counts).map(Number);
  const first = Math.min(...starts);
  const last = Math.max(...starts);

  const data = [];
  for (let start = first; start <= last; start += BUCKET_MINUTES) {
    data.push({ bucket: toLabel(start), count: counts[start] || 0 });
  }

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
