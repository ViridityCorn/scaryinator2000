function StatsPanel({ events }) {
  const totalEvents = events.length;
  const totalGrams = events.reduce((sum, event) => sum + event.gramsTaken, 0);
  // const scares = events.filter((event) => event.scareTriggered).length;
  const avarage = totalEvents === 0 ? 0 : totalGrams / totalEvents;
  return (
    <div>
      <p>Candy left: </p>
      <p>Run out at: </p>

      {/* <p>Total scares: {scares}</p> */}
      <p>Average: {avarage.toFixed(2)}</p>
      <p>Total events: {totalEvents}</p>
      <p>Total grams taken: {totalGrams.toFixed(2)}</p>
      <p>Last candy taken: </p>
    </div>
  );
}
export default StatsPanel;
