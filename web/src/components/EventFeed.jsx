function EventFeed({ events }) {
  if (events.length === 0) return <p>No candy taken yet</p>;

  return (
    <table>
      <thead>
        <tr>
          <th>Time</th>
          <th>Type</th>
          <th>Grams</th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => (
          <tr key={event.id}>
            <td> {event.timestamp}</td>
            <td>{event.type}</td>
            <td>{Math.abs(event.change).toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export default EventFeed;
