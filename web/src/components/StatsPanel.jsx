function StatsPanel({ events }) {
  const totalEvents = events.length;
  const totalGrams = events.reduce((sum, event) => sum + event.gramsTaken, 0);
  const scares = events.filter((event) => event.scareTriggered).length;
  const avarage =
    events.length === 0 ? 0 : Math.round(totalGrams / events.length);
  return (
    <div>
      <p>Total events: {totalEvents}</p>
      <p>Total grams: {totalGrams}</p>
      <p>Total scares: {scares}</p>
      <p>Avarage: {avarage}</p>
    </div>
  );
}
export default StatsPanel;
