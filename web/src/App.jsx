import { useState, useEffect } from "react";
import CandyCard from "./components/CandyCard";
import WeightChart from "./components/WeightChart";
import EventFeed from "./components/EventFeed";
import StatsPanel from "./components/StatsPanel";
import RushChart from "./components/RushChart";

// The device we want to retrieve events from
const DEVICE_ID = "bowl";
const MIN_DROP = 1;

function toCandyEvents(measurements) {
  return measurements
    .map((m, index) => {
      const previous = index === 0 ? m : measurements[index - 1];

      return {
        id: m.id,
        timestamp: new Date(m.received_at).toLocaleTimeString("en-GB"),
        gramsTaken: previous.weight_g - m.weight_g,
      };
    })
    .filter((event) => event.gramsTaken >= MIN_DROP);
}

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
          `/api/devices/${encodeURIComponent(DEVICE_ID)}/weight_change?after=${latestId}&limit=100`,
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
          latestId = Math.max(latestId, ...data.map((event) => event.id));

          // Add the new events to our existing list.
          setEvents((previous) => [...previous, ...data]);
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

  const latest = events[events.length - 1];
  const currentWeight = latest ? latest.weight_g : 0;
  const candyEvents = toCandyEvents(events);

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Something went wrong: {error}</p>;

  return (
    <div>
      <CandyCard grams={currentWeight} />
      <EventFeed events={candyEvents} />
      <StatsPanel events={candyEvents} />
      <WeightChart events={events} />
      <RushChart events={candyEvents} />
    </div>
  );
}

export default App;
