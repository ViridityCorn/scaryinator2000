function StatsPanel({ events, currentWeight, lastUpdated, deviceId }) {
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

  async function handleTare() {
    try {
      const response = await fetch(
        `/api/devices/${encodeURIComponent(deviceId)}/tare`,
      );
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      window.alert(`Tare failed: ${message}`);
    }
  }

  return (
    <div className="overview">
      <div className="hero">
        <div>
          <p className="label">Candy left</p>
          <p className="value">{currentWeight.toFixed(2)} g</p>
        </div>
        <div>
          <p className="label">Run out at</p>
          <p className="value">{runOutAt}</p>
        </div>
      </div>

      <div className="tiles">
        <div>
          <p className="label">Average</p>
          <p className="small-value">{avarage.toFixed(2)} g</p>
        </div>
        <div>
          <p className="label">Total events</p>
          <p className="small-value">{totalEvents}</p>
        </div>
        <div>
          <p className="label">Total grams taken</p>
          <p className="small-value">{totalGrams.toFixed(2)} g</p>
        </div>
        <div>
          <p className="label">Last candy taken</p>
          <p className="small-value">{lastTaken ? lastTaken.timestamp : "–"}</p>
        </div>
      </div>

      <div className="footer">
        <p className="label">
          Last updated{" "}
          {lastUpdated ? lastUpdated.toLocaleTimeString("en-GB") : "–"}
        </p>
        <button className="tare" onClick={handleTare}>
          Tare
        </button>
      </div>
    </div>
  );
}
export default StatsPanel;
