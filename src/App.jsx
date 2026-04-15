import { useState, useEffect } from "react";

/* -----------------------------
   DERIVED LOGIC (NO SCORING)
------------------------------*/

function getCurrentHardship(events) {
  if (!events || events.length === 0) return null;

  // Find most recent ACTIVE hardship
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].status === "active") {
      return {
        type: events[i].type,
        timestamp: events[i].timestamp,
      };
    }
  }

  return null;
}

function getContinuityState(events) {
  const now = Date.now();

  if (!events || events.length === 0) {
    return {
      state: "No history",
      lastHardshipTime: null,
      daysSinceLastHardship: null,
      activeCount: 0,
      note: "No recorded hardship events yet.",
    };
  }

  const activeEvents = events.filter((e) => e.status === "active");

  // Find last hardship (active or resolved)
  let lastEvent = null;
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].timestamp) {
      lastEvent = events[i];
      break;
    }
  }

  const lastHardshipTime = lastEvent?.timestamp || null;

  const daysSinceLastHardship = lastHardshipTime
    ? Math.floor((now - lastHardshipTime) / (1000 * 60 * 60 * 24))
    : null;

  // Neutral state classification (NO scoring)
  let state = "Stable";

  if (activeEvents.length > 0) {
    state = "In hardship";
  } else if (daysSinceLastHardship !== null && daysSinceLastHardship < 30) {
    state = "Recovering";
  }

  return {
    state,
    lastHardshipTime,
    daysSinceLastHardship,
    activeCount: activeEvents.length,
    note:
      state === "Stable"
        ? "No active hardship detected."
        : state === "In hardship"
        ? "Active hardship recorded."
        : "Recent hardship history present.",
  };
}

/* -----------------------------
   APP
------------------------------*/

function App() {
  const [account, setAccount] = useState(null);
  const [hardshipEvents, setHardshipEvents] = useState([]);
  const [selectedType, setSelectedType] = useState("general");

  const currentHardship = getCurrentHardship(hardshipEvents);
  const continuity = getContinuityState(hardshipEvents);

  /* -----------------------------
     LOAD FROM STORAGE
  ------------------------------*/
  useEffect(() => {
    if (!account) return;

    const saved = localStorage.getItem(`hardshipEvents_${account}`);

    if (saved) {
      try {
        setHardshipEvents(JSON.parse(saved));
      } catch (e) {
        console.error("Error loading events:", e);
      }
    } else {
      setHardshipEvents([]);
    }
  }, [account]);

  /* -----------------------------
     WALLET
  ------------------------------*/
  async function connectWallet() {
    if (!window.ethereum) {
      alert("MetaMask not found");
      return;
    }

    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });

    setAccount(accounts[0]);
  }

  /* -----------------------------
     EVENTS
  ------------------------------*/
  function declareHardship() {
    if (!account) return;

    const event = {
      id: crypto.randomUUID(),
      type: selectedType,
      timestamp: Date.now(),
      status: "active",
    };

    const updated = [...hardshipEvents, event];

    setHardshipEvents(updated);
    localStorage.setItem(
      `hardshipEvents_${account}`,
      JSON.stringify(updated)
    );
  }

  function recoverHardship() {
    if (!account) return;

    const now = Date.now();

    const updated = hardshipEvents.map((e) => {
      if (e.status === "active") {
        return {
          ...e,
          status: "resolved",
          resolvedAt: now,
        };
      }
      return e;
    });

    setHardshipEvents(updated);
    localStorage.setItem(
      `hardshipEvents_${account}`,
      JSON.stringify(updated)
    );
  }

  /* -----------------------------
     UI
  ------------------------------*/
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "#e5e7eb",
        padding: "24px",
        fontFamily:
          "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* Header */}
      <header style={{ marginBottom: "24px" }}>
        <h1 style={{ margin: 0 }}>Ruaviel Continuity Dashboard</h1>
        <p style={{ margin: 0, color: "#9ca3af" }}>
          Stability and hardship state view
        </p>
      </header>

      {/* Wallet */}
      <div style={{ marginBottom: "24px" }}>
        <button
          onClick={connectWallet}
          style={{
            padding: "8px 16px",
            borderRadius: "999px",
            border: "1px solid #4b5563",
            background: account ? "#22c55e" : "transparent",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          {account ? "Wallet Connected" : "Connect Wallet"}
        </button>

        <div style={{ fontSize: "12px", color: "#9ca3af", marginTop: "6px" }}>
          {account || "No wallet connected"}
        </div>
      </div>

      {/* Hardship Controls */}
      <div style={{ marginBottom: "24px" }}>
        <label>
          Hardship Type:{" "}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
          >
            <option value="general">General</option>
            <option value="job_loss">Job Loss</option>
            <option value="medical">Medical</option>
            <option value="reduced_hours">Reduced Hours</option>
            <option value="unexpected_expense">Unexpected Expense</option>
          </select>
        </label>

        <div style={{ marginTop: "12px" }}>
          <button onClick={declareHardship}>Declare Hardship</button>
          <button onClick={recoverHardship} style={{ marginLeft: "8px" }}>
            Recover
          </button>
        </div>
      </div>

      {/* Current State (NO SCORING) */}
      <div
        style={{
          padding: "16px",
          border: "1px solid #334155",
          borderRadius: "10px",
          marginBottom: "24px",
        }}
      >
        <h2 style={{ marginTop: 0 }}>Current State</h2>

        <p>
          <strong>Status:</strong> {continuity.state}
        </p>

        <p style={{ color: "#9ca3af" }}>{continuity.note}</p>

        <p>
          <strong>Active hardship:</strong>{" "}
          {currentHardship ? currentHardship.type : "None"}
        </p>

        <p>
          <strong>Last hardship:</strong>{" "}
          {continuity.lastHardshipTime
            ? new Date(continuity.lastHardshipTime).toLocaleString()
            : "N/A"}
        </p>

        <p>
          <strong>Days since last hardship:</strong>{" "}
          {continuity.daysSinceLastHardship ?? "N/A"}
        </p>
      </div>

      {/* Event History */}
      <div>
        <h2>History</h2>

        {hardshipEvents.length === 0 ? (
          <p>No events recorded.</p>
        ) : (
          hardshipEvents.map((e) => (
            <div
              key={e.id}
              style={{
                padding: "10px",
                borderBottom: "1px solid #1f2937",
              }}
            >
              <div>
                <strong>{e.type}</strong> — {e.status}
              </div>
              <div style={{ fontSize: "12px", color: "#9ca3af" }}>
                {new Date(e.timestamp).toLocaleString()}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default App;















