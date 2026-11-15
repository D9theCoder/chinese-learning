"use client";
import { useT } from "@/lib/i18n/LanguageProvider";
import { brandName } from "@/components/brand/BrandMark";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DownloadIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SettingRow } from "@/components/ui/setting-row";
import { Card } from "@/components/ui/card";
import { StudyAlert } from "@/components/ui/study-alert";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
/** One install lifecycle. "waiting" means the browser has not offered a prompt;
 * "requested", "cancelled" and "failed" are outcomes of a prompt the learner opened. */
type InstallPhase = "waiting" | "available" | "prompting" | "requested" | "cancelled" | "failed" | "installed";
const outcomeMessages: Partial<Record<InstallPhase, string>> = {
  requested: "Installation requested. Follow your browser’s instructions to finish.",
  cancelled: "Installation cancelled. You can still install later from your browser menu.",
  failed: "The install prompt could not open. Try installing from your browser menu instead.",
};
const InstallContext = createContext<{ phase: InstallPhase; install: () => Promise<void> } | null>(null);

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
  const prompt = useRef<InstallPrompt | null>(null);
  const [phase, setPhase] = useState<InstallPhase>("waiting");
  useEffect(() => {
    const beforeInstall = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallPrompt;
      setPhase((current) => (current === "installed" || current === "prompting" ? current : "available"));
    };
    const appInstalled = () => {
      prompt.current = null;
      setPhase("installed");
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
    setPhase("prompting");
    // An appinstalled event during the prompt wins over the prompt's outcome.
    const settle = (outcome: InstallPhase) => setPhase((current) => (current === "prompting" ? outcome : current));
    try {
      await request.prompt();
      const choice = await request.userChoice;
      settle(choice.outcome === "accepted" ? "requested" : "cancelled");
    } catch {
      settle("failed");
    }
  }
  return (
    <InstallContext.Provider value={{ phase, install }}>
      {children}
    </InstallContext.Provider>
  );
}

export function InstallApp({ variant = "card" }: { variant?: "card" | "row" }) {
  const t = useT();
  const app = useContext(InstallContext);
  const environment = useSyncExternalStore(subscribeEnvironment, installEnvironment, () => "checking");
  if (!app) return null;
  const { phase } = app;
  const outcome = outcomeMessages[phase];
  const installed = phase === "installed" || environment === "standalone";
  const menuHelp = (
    <details>
      <summary className="min-h-11 py-2.5 cursor-pointer list-item">
        {t("Install from your browser menu")}
      </summary>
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
  );
  if (variant === "row") {
    return (
      <>
        <SettingRow
          label={t("Install {name}", { name: brandName })}
          hint={installed ? t("App installed. You can open it from your home screen or app launcher.") : t("Open {name} from your home screen or desktop in its own app window.", { name: brandName })}
        >
          {!installed && phase === "available" ? (
            <Button variant="secondary" onClick={() => void app.install()}>
              <DownloadIcon aria-hidden="true" />
              {t("Install app")}
            </Button>
          ) : null}
        </SettingRow>
        {!installed && phase === "prompting" ? <p className="setting-row-note" role="status">{t("Complete the installation in your browser’s prompt.")}</p> : null}
        {!installed && outcome ? (
          <StudyAlert variant={phase === "failed" ? "error" : "helper"} role={phase === "failed" ? undefined : "status"}>
            {t(outcome)}
          </StudyAlert>
        ) : null}
        {!installed && phase !== "available" && environment === "insecure" ? (
          <p className="setting-row-note">{t("Installation requires a secure connection. Open this site over HTTPS, then try again.")}</p>
        ) : null}
        {!installed && phase !== "available" && environment !== "checking" && environment !== "insecure" ? (
          <div className="setting-row-note">{menuHelp}</div>
        ) : null}
      </>
    );
  }
  return (
    <Card className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5" aria-labelledby="install-app-title">
      <h2 id="install-app-title">{t("Install {name}", { name: brandName })}</h2>
      <p>{t("Open {name} from your home screen or desktop in its own app window.", { name: brandName })}</p>
      {installed ? (
        <p role="status">{t("App installed. You can open it from your home screen or app launcher.")}</p>
      ) : (
        <>
          {phase === "available" && (
            <Button onClick={() => void app.install()}>
              <DownloadIcon aria-hidden="true" />
              {t("Install app")}
            </Button>
          )}
          {phase === "prompting" && <p role="status">{t("Complete the installation in your browser’s prompt.")}</p>}
          {outcome && (
            <StudyAlert variant={phase === "failed" ? "error" : "helper"} role={phase === "failed" ? undefined : "status"}>
              {t(outcome)}
            </StudyAlert>
          )}
          {environment === "checking" ? (
            <p className="small muted">{t("Checking install options…")}</p>
          ) : environment === "insecure" ? (
            <p className="small muted">
              {t("Installation requires a secure connection. Open this site over HTTPS, then try again.")}
            </p>
          ) : (
            menuHelp
          )}
        </>
      )}
    </Card>
  );
}
