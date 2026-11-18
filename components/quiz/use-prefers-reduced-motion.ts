"use client";

import { useEffect, useState } from "react";

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** True when reduced motion is active or the Celebrations preference is "off". */
export function useQuizMotionReduced() {
  const prefersReduced = usePrefersReducedMotion();
  const [celebrationsOff, setCelebrationsOff] = useState(() =>
    typeof document !== "undefined" ? document.documentElement.dataset.celebrations === "off" : false,
  );
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setCelebrationsOff(root.dataset.celebrations === "off");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-celebrations"] });
    return () => observer.disconnect();
  }, []);
  return prefersReduced || celebrationsOff;
}
