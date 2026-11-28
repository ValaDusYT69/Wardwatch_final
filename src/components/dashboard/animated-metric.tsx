"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getMotionPreference() {
  return window.matchMedia(motionQuery).matches;
}

function getServerMotionPreference() {
  return false;
}

export function AnimatedMetric({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(value);
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    getMotionPreference,
    getServerMotionPreference,
  );
  const formattedValue = value.toLocaleString();

  useEffect(() => {
    if (reducedMotion) return;

    const startTime = performance.now();
    let frameId = 0;
    const duration = 560;

    function animate(now: number) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) frameId = window.requestAnimationFrame(animate);
    }

    frameId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frameId);
  }, [reducedMotion, value]);

  return <span aria-label={formattedValue}>{(reducedMotion ? value : displayValue).toLocaleString()}</span>;
}
