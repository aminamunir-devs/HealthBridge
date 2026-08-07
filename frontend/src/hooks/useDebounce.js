import { useState, useEffect } from "react";

/**
 * Waits until the user stops typing before giving back the new value.
 *
 * Without this, typing "ahmed" fires 5 separate requests. With it, only one
 * request goes out, 400ms after the last key press.
 *
 * How it works: every time `value` changes we start a timer. If the value
 * changes again before the timer finishes, the cleanup function cancels the
 * old timer and a fresh one starts. Only the last one survives.
 */
export default function useDebounce(value, delay = 400) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}
