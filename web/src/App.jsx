//import "./App.css";
import { useState, useEffect } from "react";
import CandyCard from "./components/CandyCard";
import EventFeed from "./components/EventFeed";
import StatsPanel from "./components/StatsPanel";
import WeightChart from "./components/WeightChart";
import RushChart from "./components/RushChart";

function App() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    function loadEvents() {
      fetch("/events.json", { cache: "no-store" })
        .then((response) => response.json())
        .then((data) => {
          setError(null);
          setEvents(data);
          setLoading(false);
        })
        .catch((err) => {
          setError(err.message);
          setLoading(false);
        });
    }

    loadEvents();
    const id = setInterval(loadEvents, 10000);

    return () => clearInterval(id);
  }, []);

  function handleEvent() {
    const newEvent = {
      id: events.length + 1,
      timestamp: new Date().toLocaleTimeString(),
      gramsTaken: Math.floor(Math.random() * 50 + 5),
      scareTriggered: Math.random() > 0.5,
    };
    setEvents([...events, newEvent]);
  }

  const startWeight = 1000;
  const totalTaken = events.reduce((sum, event) => sum + event.gramsTaken, 0);

  if (loading) return <p>Loading...</p>;
  if (error) return <p>Something went wrong: {error}</p>;

  return (
    <div>
      <CandyCard grams={startWeight - totalTaken} />
      <EventFeed events={events} />
      <StatsPanel events={events} />
      <WeightChart events={events} startWeight={startWeight} />
      <RushChart events={events} />
      {/*needs to be removed at some point*/}
      <button onClick={handleEvent}>Add fake event</button>
    </div>
  );
}

export default App;
