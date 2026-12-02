import { LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";

function WeightChart({ events }) {
  const data = events.map((event) => ({
    time: new Date(event.received_at).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    weight: event.weight_g,
  }));

  return (
    <LineChart
      width={500}
      height={300}
      data={data}
      margin={{ bottom: 20, right: 30 }}
    >
      <XAxis
        dataKey={"time"}
        label={{ value: "Time", position: "insideBottom", offset: -10 }}
      />
      <YAxis
        domain={["0", "dataMax + 50"]}
        label={{ value: "Candy left (g)", angle: -90, position: "insideLeft" }}
      />
      <Tooltip formatter={(value) => [value.toFixed(2) + " g", "candy left"]} />
      <Line dataKey="weight" />
    </LineChart>
  );
}

export default WeightChart;
