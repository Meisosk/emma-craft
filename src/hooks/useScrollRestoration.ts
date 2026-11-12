import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const STORAGE_KEY = "emma-craft-scroll";
const RESTORE_DURATION = 2000;

function loadPositions() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
    return new Map<string, number>(Array.isArray(saved) ? saved : []);
  } catch {
    return new Map<string, number>();
  }
}

const positions = loadPositions();

function savePositions() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...positions]));
  } catch (err) {
    console.error("Failed to save scroll positions:", err);
  }
}

const USER_SCROLL_EVENTS = ["wheel", "touchstart", "keydown", "mousedown"];

function holdScroll(y: number) {
  const started = performance.now();
  let frame = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    USER_SCROLL_EVENTS.forEach((type) => window.removeEventListener(type, stop));
  };

  const hold = () => {
    if (window.scrollY !== y) window.scrollTo(0, y);
    if (performance.now() - started > RESTORE_DURATION) return stop();
    frame = requestAnimationFrame(hold);
  };

  USER_SCROLL_EVENTS.forEach((type) =>
    window.addEventListener(type, stop, { passive: true })
  );
  hold();
  return stop;
}

export function useScrollRestoration() {
  const { key, hash } = useLocation();
  const navigationType = useNavigationType();
  const currentKey = useRef(key);

  useEffect(() => {
    history.scrollRestoration = "manual";
    const onScroll = () => positions.set(currentKey.current, window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", savePositions);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", savePositions);
      history.scrollRestoration = "auto";
    };
  }, []);

  useLayoutEffect(() => {
    currentKey.current = key;
    const saved = positions.get(key);
    if (navigationType === "POP" && saved !== undefined) {
      return holdScroll(saved);
    }
    if (!hash) window.scrollTo(0, 0);
  }, [key, hash, navigationType]);
}
