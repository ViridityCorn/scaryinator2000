import { LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";

function WeightChart({ events, startWeight }) {
  const data = events.map((event, index) => {
    const takenSoFar = events
      .slice(0, index + 1)
      .reduce((sum, e) => sum + e.gramsTaken, 0);
    return { timestamp: event.timestamp, weight: startWeight - takenSoFar };
  });

  return (
    <LineChart width={500} height={250} data={data}>
      <XAxis dataKey={"timestamp"} />
      <YAxis />
      <Tooltip />
      <Line dataKey="weight" />
    </LineChart>
  );
}

export default WeightChart;
