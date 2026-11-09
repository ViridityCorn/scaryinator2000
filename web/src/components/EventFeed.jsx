function EventFeed({ events }) {
  return (
    <ul>
      {events.map((event) => (
        <li key={event.id}>
          {event.timestamp}: {event.gramsTaken} g taken,{" "}
          {event.scareTriggered ? "scare!" : "no scare"}
        </li>
      ))}
    </ul>
  );
}
export default EventFeed;
