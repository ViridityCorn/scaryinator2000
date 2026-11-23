import { LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";

function WeightChart({ events, startWeight }) {
  const data = events.map((event, index) => {
    const takenSoFar = events
      .slice(0, index + 1)
      .reduce((sum, e) => sum + e.gramsTaken, 0);
    return { timestamp: event.timestamp, weight: startWeight - takenSoFar };
  });

  return (
    <LineChart width={500} height={300} data={data}>
      <XAxis
        dataKey={"timestamp"}
        label={{ value: "Time", position: "insideBottom", offset: -4 }}
      />
      <YAxis
        domain={["auto", "auto"]}
        label={{ value: "Candy left (g)", angle: -90, position: "insideLeft" }}
      />
      <Tooltip formatter={(value) => [value.toFixed(2) + " g", "candy left"]} />
      <Line dataKey="weight" />
    </LineChart>
  );
}

export default WeightChart;
