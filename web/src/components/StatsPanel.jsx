function StatsPanel({ events, currentWeight, lastUpdated }) {
  const taken = events.filter((event) => event.type === "taken");

  const totalEvents = taken.length;
  const totalGrams = taken.reduce(
    (sum, event) => sum + Math.abs(event.change),
    0,
  );
  // const scares = events.filter((event) => event.scareTriggered).length;
  const avarage = totalEvents === 0 ? 0 : totalGrams / totalEvents;
  const lastTaken = taken[taken.length - 1];
  let runOutAt = "–";

  if (currentWeight <= 0) {
    runOutAt = "Empty";
  } else if (taken.length >= 2) {
    const firstTime = new Date(taken[0].receivedAt);
    const lastTime = new Date(lastTaken.receivedAt);
    const minutes = (lastTime - firstTime) / 60000;
    const gramsAfterFirst = totalGrams - Math.abs(taken[0].change);

    if (minutes > 0 && gramsAfterFirst > 0) {
      const gramsPerMinute = gramsAfterFirst / minutes;
      const minutesLeft = currentWeight / gramsPerMinute;
      const runOutTime = new Date(lastTime.getTime() + minutesLeft * 60000);
      runOutAt = runOutTime.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }

  return (
    <div>
      <p>Candy left: {currentWeight.toFixed(2)} g</p>
      <p>Run out at: {runOutAt}</p>

      {/* <p>Total scares: {scares}</p> */}
      <p>Average: {avarage.toFixed(2)}</p>
      <p>Total events: {totalEvents}</p>
      <p>Total grams taken: {totalGrams.toFixed(2)}</p>
      <p>Last candy taken: {lastTaken ? lastTaken.timestamp : "-"}</p>
      <p>
        Last updated:{" "}
        {lastUpdated ? lastUpdated.toLocaleTimeString("en-GB") : "-"}
      </p>
      <button>Tare</button>
    </div>
  );
}
export default StatsPanel;
