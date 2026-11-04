"use client";
import { useT } from "@/lib/i18n/LanguageProvider";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StudyAlert } from "@/components/ui/study-alert";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
const InstallContext = createContext<{
  available: boolean;
  installed: boolean;
  busy: boolean;
  message: string;
  failed: boolean;
  install: () => Promise<void>;
} | null>(null);

function subscribeEnvironment(notify: () => void) {
  const display = window.matchMedia?.("(display-mode: standalone)");
  display?.addEventListener("change", notify);
  return () => display?.removeEventListener("change", notify);
}
function installEnvironment() {
  if (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
    return "standalone";
  return window.isSecureContext ? "secure" : "insecure";
}

/** Capture the one-use browser prompt across client-side navigation. */
export function InstallAppProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const prompt = useRef<InstallPrompt | null>(null);
  const [available, setAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const beforeInstall = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallPrompt;
      setAvailable(true);
      setMessage("");
      setFailed(false);
    };
    const appInstalled = () => {
      prompt.current = null;
      setAvailable(false);
      setInstalled(true);
      setMessage("");
      setFailed(false);
    };
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", appInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", beforeInstall);
      window.removeEventListener("appinstalled", appInstalled);
    };
  }, []);
  async function install() {
    const request = prompt.current;
    if (!request) return;
    // Consume synchronously: a browser prompt cannot be shown twice.
    prompt.current = null;
    setAvailable(false);
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      await request.prompt();
      const choice = await request.userChoice;
      setMessage(
        choice.outcome === "accepted"
          ? t("Installation requested. Follow your browser’s instructions to finish.")
          : t("Installation cancelled. You can still install later from your browser menu."),
      );
    } catch {
      setFailed(true);
      setMessage(t("The install prompt could not open. Try installing from your browser menu instead."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <InstallContext.Provider value={{ available, installed, busy, message, failed, install }}>
      {children}
    </InstallContext.Provider>
  );
}

export function InstallApp() {
  const t = useT();
  const app = useContext(InstallContext);
  const environment = useSyncExternalStore(subscribeEnvironment, installEnvironment, () => "checking");
  if (!app) return null;
  return (
    <Card className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5" aria-labelledby="install-app-title">
      <h2 id="install-app-title">{t("Install Chinese learning")}</h2>
      <p>{t("Open Chinese learning from your home screen or desktop in its own app window.")}</p>
      {app.installed || environment === "standalone" ? (
        <p role="status">{t("App installed. You can open it from your home screen or app launcher.")}</p>
      ) : (
        <>
          {app.available && (
            <Button onClick={() => void app.install()} disabled={app.busy}>
              <Download aria-hidden="true" />
              {t("Install app")}
            </Button>
          )}
          {app.busy && <p role="status">{t("Complete the installation in your browser’s prompt.")}</p>}
          {app.message && (
            <StudyAlert variant={app.failed ? "error" : "info"} role={app.failed ? undefined : "status"}>
              {t(app.message)}
            </StudyAlert>
          )}
          {environment === "checking" ? (
            <p className="small muted">{t("Checking install options…")}</p>
          ) : environment === "insecure" ? (
            <p className="small muted">
              {t("Installation requires a secure connection. Open this site over HTTPS, then try again.")}
            </p>
          ) : (
            <details>
              <summary>{t("Install from your browser menu")}</summary>
              <ul>
                <li>
                  <strong>{t("Android Chrome or Brave:")}</strong>{" "}
                  {t("open the browser menu and choose Install app or Add to Home screen, if offered.")}
                </li>
                <li>
                  <strong>{t("iPhone or iPad:")}</strong>{" "}
                  {t("open this site in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if shown.")}
                </li>
                <li>
                  <strong>{t("Desktop Chrome, Edge, or Brave:")}</strong>{" "}
                  {t("use the install icon in the address bar or the browser menu’s install option, if offered.")}
                </li>
              </ul>
              <p className="small muted">
                {t("If no install option appears, this browser may not support installation, the app may already be installed, or browser policy may prevent it.")}
              </p>
            </details>
          )}
        </>
      )}
    </Card>
  );
}
