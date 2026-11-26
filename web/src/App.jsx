
import { useState, useEffect } from "react";
import CandyCard from "./components/CandyCard";
import EventFeed from "./components/EventFeed";
import StatsPanel from "./components/StatsPanel";
import WeightChart from "./components/WeightChart";

// The device we want to retrieve events from
const DEVICE_ID = "bowl";

function App() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Keep track of the latest event we've received.
    // This allows us to only fetch new events on subsequent requests.
    let latestId = 0;
    let active = true;
    let timeoutId;

    async function loadEvents() {
      try {
        // Fetch events from the API.
        // The "after" parameter tells the API to only return newer events.
        const response = await fetch(
          `/api/devices/${encodeURIComponent(DEVICE_ID)}/weight_change?after=${latestId}&limit=100`
        );

        // fetch() does not automatically throw an error for HTTP errors (e.g. 404).
        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();

        // Don't update state if the component has been unmounted.
        if (!active) return;

        if (data.length > 0) {
          // Remember the latest event ID so we don't fetch these events again.
          latestId = Math.max(latestId, ...data.map(event => event.id));

          // Add the new events to our existing list.
          setEvents(previous => [...previous, ...data]);
        }

        setError(null);
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setLoading(false);

          // Fetch new events again in 5 seconds.
          // Using setTimeout ensures requests don't overlap.
          timeoutId = setTimeout(loadEvents, 5000);
        }
      }
    }

    // Fetch events immediately when the page loads.
    loadEvents();

    // Clean up when the component is unmounted.
    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, []);

  const startWeight = 1000;

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Something went wrong: {error}</p>;

  return (
    <div>
      <CandyCard grams={startWeight} />
      <EventFeed events={events} />
      <StatsPanel events={events} />
      <WeightChart events={events} startWeight={startWeight} />
    </div>
  );
}

export default App;
