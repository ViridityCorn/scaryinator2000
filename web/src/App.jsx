import "./App.css";
import { useState } from "react";
import CandyCard from "./components/CandyCard";
import EventFeed from "./components/EventFeed";

function App() {
  const [events, setEvents] = useState([
    { id: 1, timestamp: "18:42", gramsTaken: 35, scareTriggered: true },
    { id: 2, timestamp: "18:45", gramsTaken: 10, scareTriggered: false },
    { id: 3, timestamp: "18:51", gramsTaken: 43, scareTriggered: true },
  ]);

  function handleEvent() {
    const newEvent = {
      id: events.length + 1,
      timestamp: new Date().toLocaleTimeString(),
      gramsTaken: Math.floor(Math.random() * 50 + 5),
      scareTriggered: Math.random() > 0.5,
    };
    0;
    setEvents([...events, newEvent]);
  }

  const startWeight = 1000;
  const totalTaken = events.reduce((sum, event) => sum + event.gramsTaken, 0);

  return (
    <div>
      <CandyCard grams={startWeight - totalTaken} />
      <EventFeed events={events} />
      <button onClick={handleEvent}>Add fake event</button>
    </div>
  );
}

export default App;
