"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";

export function ServiceWorkerRegistration() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => {
      if (active)
        setWaiting(
          registration?.active && navigator.serviceWorker.controller
            ? registration.waiting
            : null,
        );
    };
    void navigator.serviceWorker
      .getRegistration("/")
      .then((existing) =>
        existing?.active && !navigator.onLine
          ? existing
          : navigator.serviceWorker.register("/sw.js", { scope: "/" }),
      )
      .then((result) => {
        registration = result;
        check();
        result.addEventListener("updatefound", () =>
          result.installing?.addEventListener("statechange", check),
        );
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);
  function update() {
    if (!waiting) return;
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.location.reload(),
      { once: true },
    );
    waiting.postMessage({ type: "SKIP_WAITING" });
  }
  return waiting ? (
    <Alert role="status">
      <p>
        An app update is ready. Your local learning records will be retained.
      </p>
      <Button variant="secondary" onClick={update}>
        Update app
      </Button>
    </Alert>
  ) : failed ? (
    <Alert variant="error">
      The offline app could not be installed. Reconnect and reload before
      relying on downloaded study.
    </Alert>
  ) : null;
}
