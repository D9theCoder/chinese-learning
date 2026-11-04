"use client";
import { useEffect, useState } from "react";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";

const UPDATE_CHECK_MS = 10 * 60 * 1000;

export function ServiceWorkerRegistration() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    // First install also fires controllerchange (clientsClaim); only an
    // existing controller being replaced means a new build took over.
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadPending = false;

    // Reload silently once the page is hidden so an update never interrupts
    // an exercise in progress.
    const reloadWhenHidden = () => {
      if (document.visibilityState === "hidden") window.location.reload();
    };
    const onControllerChange = () => {
      if (!hadController || reloadPending) return;
      reloadPending = true;
      if (document.visibilityState === "hidden") window.location.reload();
      else document.addEventListener("visibilitychange", reloadWhenHidden);
    };
    const checkForUpdate = () => {
      if (navigator.onLine) void registration?.update().catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") checkForUpdate();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(checkForUpdate, UPDATE_CHECK_MS);

    void navigator.serviceWorker
      .getRegistration("/")
      .then((existing) =>
        existing?.active && !navigator.onLine
          ? existing
          : navigator.serviceWorker.register("/sw.js", { scope: "/" }),
      )
      .then((result) => {
        registration = result;
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      window.clearInterval(timer);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("visibilitychange", reloadWhenHidden);
    };
  }, []);
  return failed ? (
    <Alert variant="error">
      <T>The offline app could not be installed. Reconnect and reload to install it.</T>
    </Alert>
  ) : null;
}
