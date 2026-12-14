import { useCallback, useEffect, useRef, useState } from "react";
import Logo from "./Logo";

const FADE_START_MS = 3000;
const DONE_MS = 3500;

/**
 * Full-screen intro splash for Qlinic.
 * Shows animated logo mark, Pacifico wordmark, tagline, and italic quote,
 * fades out after 3s, and invokes onDone after 3.5s (or immediately on Skip).
 */
export default function Intro({ onDone }) {
  const [fading, setFading] = useState(false);
  const completedRef = useRef(false);

  const finishNow = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onDone();
  }, [onDone]);

  const handleSkip = useCallback(() => {
    if (completedRef.current) return;
    setFading(true);
    window.setTimeout(finishNow, 320);
  }, [finishNow]);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), FADE_START_MS);
    const doneTimer = window.setTimeout(finishNow, DONE_MS);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [finishNow]);

  return (
    <div
      className={`intro-screen ${fading ? "intro-screen--fading" : ""}`}
      role="dialog"
      aria-label="Welcome to Qlinic"
    >
      {/* Floating blurred circles */}
      <div className="intro-circles" aria-hidden="true">
        <span className="intro-circle intro-circle--teal" />
        <span className="intro-circle intro-circle--sky" />
        <span className="intro-circle intro-circle--mint" />
      </div>

      <button
        type="button"
        className="intro-skip-btn"
        onClick={handleSkip}
        aria-label="Skip intro"
      >
        Skip
      </button>

      <div className="intro-center">
        <div className="intro-logo-wrap">
          <Logo size={68} />
        </div>

        <h1 className="intro-wordmark">
          <span className="brand-q">Q</span>linic
        </h1>
        <p className="intro-tagline">Your turn, without the wait.</p>
        <p className="intro-quote">&ldquo;Time respected is trust earned.&rdquo;</p>
      </div>

      <div className="intro-progress" aria-hidden="true">
        <div className="intro-progress__fill" />
      </div>
    </div>
  );
}
