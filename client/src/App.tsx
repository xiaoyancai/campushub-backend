import { useState } from "react";
import {
  errorMessage,
  setReservationToken,
  startDemoSession,
  type Resource,
} from "./api/campushubApi";

import { ResourceList } from "./components/ResourceList";
import { BookingForm } from "./components/BookingForm";
import { UserReservations } from "./components/UserReservations";
import styles from "./styles.module.css";

const operatorMode = new URLSearchParams(window.location.search).has("operator");

export default function App() {
  const [tab, setTab] = useState<"explore" | "bookings">("explore");
  const [userId, setUserId] = useState(operatorMode ? "student-001" : "");
  const [draft, setDraft] = useState("student-001");
  const [startingDemo, setStartingDemo] = useState(false);
  const [demoError, setDemoError] = useState("");
  const [tokenDraft, setTokenDraft] = useState("");
  const [selected, setSelected] = useState<Resource | null>(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");

  async function openDemo(): Promise<boolean> {
    if (userId) return true;
    if (startingDemo) return false;
    setStartingDemo(true);
    setDemoError("");
    try {
      const session = await startDemoSession();
      setReservationToken(session.token, true);
      setUserId(session.userId);
      return true;
    } catch (error: unknown) {
      setDemoError(errorMessage(error));
      return false;
    } finally {
      setStartingDemo(false);
    }
  }

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <a href="#" className={styles.logo}>
          ▦{" "}
          <span>
            campus<span className={styles.logoLight}>hub</span>
            <small>MORE POSSIBILITIES. ONE CAMPUS.</small>
          </span>
        </a>
        <nav aria-label="Main navigation">
          <button
            aria-current={tab === "explore" ? "page" : undefined}
            onClick={() => setTab("explore")}
          >
            Explore resources
          </button>
          <button
            aria-current={tab === "bookings" ? "page" : undefined}
            disabled={startingDemo}
            onClick={async () => {
              if (await openDemo()) setTab("bookings");
            }}
          >
            My bookings
          </button>
        </nav>
        <span className={styles.avatar}>CH</span>
      </header>
      <main>
        <div className={styles.identity}>
          <span>{operatorMode ? "STUDENT WORKSPACE" : "GUEST DEMO"}</span>
          {operatorMode ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim() && tokenDraft.trim()) {
                  setReservationToken(tokenDraft.trim());
                  setTokenDraft("");
                  setUserId(draft.trim());
                  setSelected(null);
                  setRevision((v) => v + 1);
                  setNotice("");
                }
              }}
            >
              <label>
                Student ID{" "}
                <input
                  aria-label="Student ID"
                  required
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
              </label>
              <label>
                Reservation access token{" "}
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={tokenDraft}
                  onChange={(e) => setTokenDraft(e.target.value)}
                />
              </label>
              <button>Apply</button>
            </form>
          ) : (
            <p>Book sample resources without signing in. Your reservations stay in this demo session.</p>
          )}
        </div>
        {startingDemo && <p role="status">Starting your demo session…</p>}
        {demoError && <p role="alert">{demoError} Try again to start a session.</p>}
        <section className={styles.hero}>
          <div>
            <span className={styles.heroTag}>YOUR CAMPUS, CONNECTED</span>
            <h1>
              Great ideas need
              <br />
              the right <em>space.</em>
            </h1>
            <p>
              Find your focus. Get hands-on. Make something happen.
              <br />
              Book the spaces and equipment that move you forward.
            </p>
            <button
              onClick={() =>
                document
                  .getElementById("content")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              Explore resources <span>↗</span>
            </button>
          </div>
          <div className={styles.heroArt} aria-hidden="true">
            <div className={styles.orbit} />
            <div className={styles.building}>▥</div>
            <div className={styles.artCaption}>
              ROOM TO THINK.
              <br />
              TOOLS TO CREATE.
            </div>
            <span className={styles.star}>✳</span>
          </div>
        </section>
        <div className={styles.infoStrip}>
          <span>01 / Find your resource</span>
          <span>02 / Choose your time</span>
          <span>03 / Make it yours</span>
        </div>
        {notice && (
          <p className={styles.success} role="status">
            {notice}
          </p>
        )}
        <div id="content">
          {tab === "explore" ? (
            <ResourceList
              onSelect={async (resource) => {
                if (await openDemo()) setSelected(resource);
              }}
            />
          ) : (
            <UserReservations
              key={userId}
              userId={userId}
              revision={revision}
            />
          )}
        </div>
      </main>
      <footer>
        <strong>campushub</strong>
        <span>A little more room for possibility.</span>
        <span>Campus resources, made simple.</span>
      </footer>
      {selected && (
        <BookingForm
          resource={selected}
          userId={userId}
          onClose={() => setSelected(null)}
          onBooked={() => {
            setSelected(null);
            setRevision((v) => v + 1);
            setNotice(
              "Reservation confirmed. Your campus plans are coming together.",
            );
            setTab("bookings");
          }}
        />
      )}
    </div>
  );
}
