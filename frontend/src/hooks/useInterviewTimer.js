import { useCallback, useEffect, useState } from "react";

/**
 * Interview timer hook supporting both Stopwatch (elapsed from session start)
 * and Countdown modes (e.g. 30m / 45m / 60m interview blocks).
 *
 * @param {{ startedAt?: string | null, durationSeconds?: number, isCompleted?: boolean }} options
 */
export function useInterviewTimer({ startedAt, durationSeconds, isCompleted = false }) {
  const [mode, setMode] = useState("stopwatch"); // "stopwatch" | "countdown"
  const [countdownLimitSeconds, setCountdownLimitSeconds] = useState(45 * 60);
  const [running, setRunning] = useState(!isCompleted);
  const [seconds, setSeconds] = useState(0);

  // Synchronize initial elapsed stopwatch value from session startedAt
  useEffect(() => {
    if (!startedAt) return;
    if (isCompleted && typeof durationSeconds === "number") {
      setSeconds(durationSeconds);
      setRunning(false);
      return;
    }
    if (mode === "stopwatch") {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
      setSeconds(diff);
    }
  }, [startedAt, durationSeconds, isCompleted, mode]);

  useEffect(() => {
    if (!running || isCompleted) return undefined;
    const interval = setInterval(() => {
      setSeconds((prev) => {
        if (mode === "countdown") {
          return prev > 0 ? prev - 1 : 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, isCompleted, mode]);

  const toggleRunning = useCallback(() => {
    setRunning((r) => !r);
  }, []);

  const reset = useCallback(() => {
    if (mode === "countdown") {
      setSeconds(countdownLimitSeconds);
    } else {
      setSeconds(0);
    }
  }, [mode, countdownLimitSeconds]);

  const startCountdown = useCallback((minutes) => {
    const total = Math.max(1, Number(minutes) || 45) * 60;
    setMode("countdown");
    setCountdownLimitSeconds(total);
    setSeconds(total);
    setRunning(true);
  }, []);

  const switchToStopwatch = useCallback(() => {
    setMode("stopwatch");
    if (startedAt && !isCompleted) {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
      setSeconds(diff);
    } else {
      setSeconds(0);
    }
    setRunning(!isCompleted);
  }, [startedAt, isCompleted]);

  const isLowWarning = mode === "countdown" && seconds > 0 && seconds <= 300;
  const isTimeUp = mode === "countdown" && seconds === 0;

  return {
    mode,
    seconds,
    running,
    isLowWarning,
    isTimeUp,
    toggleRunning,
    reset,
    startCountdown,
    switchToStopwatch,
  };
}
