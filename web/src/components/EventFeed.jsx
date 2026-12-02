function EventFeed({ events }) {
  if (events.length === 0) return <p>No candy taken yet</p>;

  return (
    <ul>
      {events.map((event) => (
        <li key={event.id}>
          {event.timestamp}: {event.gramsTaken.toFixed(2)} g taken
          {/* {event.scareTriggered ? "scare!" : "no scare"} */}
        </li>
      ))}
    </ul>
  );
}
export default EventFeed;
