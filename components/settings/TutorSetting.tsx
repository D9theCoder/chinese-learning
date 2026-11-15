"use client";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ExternalLinkIcon, KeyIcon, LoaderIcon, PlusIcon, RefreshIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Input } from "@/components/ui/input";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { useT } from "@/lib/i18n/LanguageProvider";
import { fetchModels, pollChatGptLogin, sealApiKey, startChatGptLogin, TutorRequestError } from "@/lib/tutor/client";
import { defaultPrefs, readPrefs, subscribePrefs, writePrefs } from "@/lib/tutor/prefs";
import { newId, shownModels, tutorDb, type TutorProvider } from "@/lib/tutor/store.client";
import { codexBaseUrl, defaultEndpoints, protocolLabels, type KeyProtocol, type ModelInfo } from "@/lib/tutor/types";

const keyProtocols: KeyProtocol[] = ["openai-chat", "openai-responses", "anthropic"];
const sectionClass = "mb-[26px] block gap-0 rounded-(--radius) bg-surface p-6";
const rowClass = "border-t border-border py-4 first:border-t-0 first:pt-0";

function errorText(error: unknown, fallback: string) {
  return error instanceof TutorRequestError || error instanceof Error ? error.message : fallback;
}

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function ModelChooser({ provider }: { provider: TutorProvider }) {
  const t = useT();
  const [filter, setFilter] = useState("");
  const [manual, setManual] = useState("");
  const filterId = useId();
  const manualId = useId();
  const visible = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return provider.models.filter((model) => !query || model.id.toLowerCase().includes(query) || model.label?.toLowerCase().includes(query));
  }, [provider.models, filter]);
  const shown = shownModels(provider);
  const toggle = (id: string, on: boolean) =>
    tutorDb.providers.update(provider.id, {
      enabled: on ? [...new Set([...shown, id])] : shown.filter((model) => model !== id),
    });
  const addManual = () => {
    const id = manual.trim();
    if (!id) return;
    const models: ModelInfo[] = provider.models.some((model) => model.id === id) ? provider.models : [...provider.models, { id }];
    void tutorDb.providers.update(provider.id, { models, enabled: [...new Set([...provider.enabled, id])] });
    setManual("");
  };
  return (
    <div className="mt-3 rounded-(--radius-control) border border-border bg-background p-3">
      {provider.models.length > 8 ? (
        <Field label={t("Filter models")} htmlFor={filterId} className="mb-2!">
          <Input id={filterId} value={filter} onChange={(event) => setFilter(event.target.value)} autoComplete="off" />
        </Field>
      ) : null}
      {provider.models.length ? (
        <fieldset className="m-0 max-h-72 overflow-y-auto border-0 p-0">
          <legend className="mb-1 text-(length:--type-label) font-semibold">{t("Show in the tutor")}</legend>
          {visible.map((model) => (
            <CheckboxField key={model.id} checked={shown.includes(model.id)} onCheckedChange={(value) => void toggle(model.id, value === true)}>
              <span className="break-all">{model.label ?? model.id}</span>
            </CheckboxField>
          ))}
          {!visible.length ? <p className="my-2 text-(length:--type-label) text-muted-foreground">{t("No models match.")}</p> : null}
        </fieldset>
      ) : (
        <p className="mt-0 mb-2 text-(length:--type-label) text-muted-foreground">
          {provider.protocol === "chatgpt" ? t("No models were listed.") : t("No models were listed. Add a model name below.")}
        </p>
      )}
      {/* ChatGPT sign-in only offers the models its account can use, so there is no add-by-name field. */}
      {provider.protocol === "chatgpt" ? null : (
        <div className="mt-3 flex items-end gap-2">
          <Field label={t("Add a model by name")} htmlFor={manualId} className="mb-0! flex-1">
            <Input
              id={manualId}
              value={manual}
              placeholder="gpt-5.5"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setManual(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addManual();
                }
              }}
            />
          </Field>
          <Button variant="secondary" onClick={addManual} disabled={!manual.trim()}>
            <PlusIcon aria-hidden="true" />
            {t("Add")}
          </Button>
        </div>
      )}
    </div>
  );
}

function ProviderRow({ provider }: { provider: TutorProvider }) {
  const t = useT();
  const [fetchState, setFetchState] = useState<{ status: "idle" | "fetching" } | { status: "failed"; problem: string }>({
    status: "idle",
  });
  const busy = fetchState.status === "fetching";
  const [expanded, setExpanded] = useState(false);
  async function refresh() {
    setFetchState({ status: "fetching" });
    try {
      const result = await fetchModels(provider.credential);
      const manual = provider.models.filter((model) => provider.enabled.includes(model.id) && !result.models.some((item) => item.id === model.id));
      await tutorDb.providers.update(provider.id, {
        models: [...result.models, ...manual],
        ...(result.credential ? { credential: result.credential } : {}),
      });
      setExpanded(true);
      setFetchState({ status: "idle" });
    } catch (error) {
      setFetchState({ status: "failed", problem: errorText(error, t("Models could not be fetched.")) });
    }
  }
  return (
    <li className={rowClass}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-[1_1_14rem]">
          <h4 className="m-0 text-(length:--type-subheading) font-semibold">{provider.label}</h4>
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            {t(protocolLabels[provider.protocol])}
            {provider.protocol === "chatgpt" ? (provider.email ? `, ${provider.email}` : "") : `, ${hostOf(provider.baseUrl)}`}
          </p>
          <p className="m-0 flex items-center gap-1.5 text-(length:--type-label) text-muted-foreground">
            <KeyIcon aria-hidden="true" className="size-3.5" />
            {t("Encrypted credential {id}, {count} models shown", { id: provider.fingerprint, count: shownModels(provider).length })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
            {expanded ? t("Hide models") : t("Choose models")}
          </Button>
          <Button variant="secondary" size="icon" aria-label={t("Fetch models from {name}", { name: provider.label })} onClick={() => void refresh()} disabled={busy}>
            {busy ? <LoaderIcon aria-hidden="true" className="animate-spin" /> : <RefreshIcon aria-hidden="true" />}
          </Button>
          <Button variant="destructive" size="icon" aria-label={t("Remove {name}", { name: provider.label })} onClick={() => void tutorDb.providers.delete(provider.id)}>
            <TrashIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
      {fetchState.status === "failed" ? <Alert variant="error">{fetchState.problem}</Alert> : null}
      {expanded ? <ModelChooser provider={provider} /> : null}
    </li>
  );
}

function AddProvider({ onDone }: { onDone(): void }) {
  const t = useT();
  const [protocol, setProtocol] = useState<KeyProtocol>("openai-chat");
  const [label, setLabel] = useState("");
  const [baseUrl, setBaseUrl] = useState(defaultEndpoints["openai-chat"]);
  const [apiKey, setApiKey] = useState("");
  // "partial" means the provider was saved but its models could not be listed.
  const [form, setForm] = useState<{ status: "editing" | "saving" } | { status: "failed" | "partial"; problem: string }>({
    status: "editing",
  });
  const busy = form.status === "saving";
  const ids = { protocol: useId(), label: useId(), url: useId(), key: useId(), urlHelp: useId() };
  async function save() {
    setForm({ status: "saving" });
    try {
      const sealed = await sealApiKey(protocol, baseUrl, apiKey);
      // The plain key leaves this form as soon as the server has sealed it.
      setApiKey("");
      let models: ModelInfo[] = [];
      let fetchProblem = "";
      try {
        models = (await fetchModels(sealed.credential)).models;
      } catch (error) {
        fetchProblem = errorText(error, t("Models could not be fetched."));
      }
      await tutorDb.providers.add({
        id: newId(),
        label: label.trim() || hostOf(sealed.baseUrl),
        protocol,
        baseUrl: sealed.baseUrl,
        credential: sealed.credential,
        fingerprint: sealed.fingerprint,
        models,
        enabled: [],
        createdAt: new Date().toISOString(),
      });
      if (fetchProblem) {
        setForm({
          status: "partial",
          problem: t("Saved, but models could not be listed: {reason} Add a model by name instead.", { reason: fetchProblem }),
        });
        return;
      }
      onDone();
    } catch (error) {
      setForm({ status: "failed", problem: errorText(error, t("The provider could not be saved.")) });
    }
  }
  return (
    <form
      className="mt-4 rounded-(--radius-control) border border-border bg-background p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h4 className="mt-0 mb-3 text-(length:--type-subheading) font-semibold">{t("Add an API provider")}</h4>
      <Field label={t("Protocol")} htmlFor={ids.protocol}>
        <Select
          value={protocol}
          onValueChange={(value) => {
            const next = value as KeyProtocol;
            if (Object.values(defaultEndpoints).includes(baseUrl) || !baseUrl) setBaseUrl(defaultEndpoints[next]);
            setProtocol(next);
          }}
        >
          <SelectTrigger id={ids.protocol}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            {keyProtocols.map((item) => (
              <SelectItem key={item} value={item}>
                {t(protocolLabels[item])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field
        label={t("Endpoint URL")}
        htmlFor={ids.url}
        helpId={ids.urlHelp}
        help={
          protocol === "anthropic"
            ? t("The Messages API base, such as https://api.anthropic.com.")
            : t("The base that ends before /chat/completions or /responses, such as https://api.openai.com/v1 or http://localhost:11434/v1.")
        }
      >
        <Input id={ids.url} type="url" inputMode="url" required value={baseUrl} autoComplete="off" spellCheck={false} aria-describedby={ids.urlHelp} onChange={(event) => setBaseUrl(event.target.value)} />
      </Field>
      <Field label={t("API key")} htmlFor={ids.key} help={t("Sent once to this app's server, encrypted there, and never shown again.")}>
        <Input
          id={ids.key}
          type="password"
          required
          value={apiKey}
          autoComplete="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          onChange={(event) => setApiKey(event.target.value)}
        />
      </Field>
      <Field label={t("Name (optional)")} htmlFor={ids.label}>
        <Input id={ids.label} value={label} placeholder={hostOf(baseUrl)} autoComplete="off" onChange={(event) => setLabel(event.target.value)} />
      </Field>
      {form.status === "failed" || form.status === "partial" ? <Alert variant="error">{form.problem}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !apiKey.trim() || !baseUrl.trim()}>
          {busy ? <LoaderIcon aria-hidden="true" className="animate-spin" /> : null}
          {t("Save and fetch models")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {form.status === "partial" ? t("Done") : t("Cancel")}
        </Button>
      </div>
    </form>
  );
}

type Login = { state: "idle" } | { state: "starting" } | { state: "waiting"; code: string; url: string } | { state: "error"; message: string };

function ChatGptSignIn({ account }: { account: TutorProvider | undefined }) {
  const t = useT();
  const [login, setLogin] = useState<Login>({ state: "idle" });
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  async function begin() {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setLogin({ state: "starting" });
    try {
      const device = await startChatGptLogin();
      setLogin({ state: "waiting", code: device.userCode, url: device.verificationUrl });
      const deadline = Date.now() + 15 * 60_000;
      while (!controller.signal.aborted && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, device.interval * 1000));
        if (controller.signal.aborted) return;
        const result = await pollChatGptLogin(device.deviceAuthId, device.userCode, controller.signal);
        if (result.status === "complete") {
          let models: ModelInfo[] = [];
          try {
            models = (await fetchModels(result.credential)).models;
          } catch {
            models = [];
          }
          await tutorDb.providers.put({
            id: account?.id ?? newId(),
            label: "ChatGPT",
            protocol: "chatgpt",
            baseUrl: codexBaseUrl,
            credential: result.credential,
            fingerprint: result.fingerprint,
            email: result.email,
            models,
            enabled: [],
            createdAt: account?.createdAt ?? new Date().toISOString(),
          });
          setLogin({ state: "idle" });
          return;
        }
      }
      if (!controller.signal.aborted) setLogin({ state: "error", message: t("The sign-in code expired. Start again.") });
    } catch (error) {
      if (controller.signal.aborted) return;
      setLogin({ state: "error", message: errorText(error, t("ChatGPT sign-in failed.")) });
    }
  }
  return (
    <div className="mt-5 border-t border-border pt-5">
      <h4 className="mt-0 mb-1 text-(length:--type-subheading) font-semibold">{t("Sign in with ChatGPT")}</h4>
      <p className="mt-0 mb-3 text-(length:--type-label) text-muted-foreground">
        {t("Use the Codex models included with a ChatGPT plan, through OpenAI's device sign-in. This connection is not a public API and may change or stop working.")}
      </p>
      {login.state === "waiting" ? (
        <div className="rounded-(--radius-control) border border-border bg-background p-4" role="status">
          <p className="mt-0 mb-2">{t("Open the OpenAI page, sign in, and enter this code:")}</p>
          <p className="my-2 font-[650] tracking-[0.18em] text-(length:--type-title) text-primary">{login.code}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild>
              <a href={login.url} target="_blank" rel="noreferrer noopener">
                {t("Open OpenAI sign-in")}
                <ExternalLinkIcon aria-hidden="true" />
              </a>
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                abort.current?.abort();
                setLogin({ state: "idle" });
              }}
            >
              {t("Cancel")}
            </Button>
          </div>
          <p className="mt-3 mb-0 flex items-center gap-2 text-(length:--type-label) text-muted-foreground">
            <LoaderIcon aria-hidden="true" className="size-4 animate-spin" />
            {t("Waiting for approval. The code expires in 15 minutes.")}
          </p>
        </div>
      ) : account ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="m-0 min-w-0 flex-[1_1_12rem] [overflow-wrap:anywhere]">
            {account.email ? t("Signed in as {email}", { email: account.email }) : t("Signed in to ChatGPT")}
          </p>
          <Button variant="secondary" onClick={() => void tutorDb.providers.delete(account.id)}>
            {t("Sign out")}
          </Button>
        </div>
      ) : (
        <Button variant="secondary" disabled={login.state === "starting"} onClick={() => void begin()}>
          {login.state === "starting" ? <LoaderIcon aria-hidden="true" className="animate-spin" /> : null}
          {t("Sign in with ChatGPT")}
        </Button>
      )}
      {login.state === "error" ? <Alert variant="error">{login.message}</Alert> : null}
    </div>
  );
}

/** Tutor providers and preferences. Credentials are sealed by the server; this
 * page only ever holds the sealed form and a short key fingerprint. */
export function TutorSetting() {
  const t = useT();
  const providers = useLiveQuery(() => tutorDb.providers.orderBy("createdAt").toArray());
  const prefs = useSyncExternalStore(subscribePrefs, readPrefs, () => defaultPrefs);
  const [adding, setAdding] = useState(false);
  const chats = useLiveQuery(() => tutorDb.threads.count());
  return (
    <Card className={sectionClass} id="tutor" aria-labelledby="tutor-title">
      <h2 id="tutor-title">{t("AI tutor")}</h2>
      <p>
        {t("Connect a language model to get help with homework, grammar, characters and pronunciation. The tutor only answers Chinese-learning questions.")}
      </p>
      <p className="text-(length:--type-label) text-muted-foreground">
        {t("API keys and sign-in tokens are encrypted by this app's server before they are saved on this device, and are never displayed or included in backups. Messages go to the provider you choose.")}
      </p>
      <h3>{t("Providers")}</h3>
      {providers?.length ? (
        <ul className="m-0 list-none p-0">
          {providers.map((provider) => (
            <ProviderRow key={provider.id} provider={provider} />
          ))}
        </ul>
      ) : providers ? (
        <p className="text-muted-foreground">{t("No providers yet.")}</p>
      ) : null}
      {adding ? (
        <AddProvider onDone={() => setAdding(false)} />
      ) : (
        <Button variant="secondary" className="mt-2" onClick={() => setAdding(true)}>
          <PlusIcon aria-hidden="true" />
          {t("Add an API provider")}
        </Button>
      )}
      <ChatGptSignIn account={providers?.find((provider) => provider.protocol === "chatgpt")} />
      <div className="mt-5 border-t border-border pt-4">
        <h3 className="mt-0">{t("Tutor preferences")}</h3>
        <CheckboxField checked={prefs.launcher} onCheckedChange={(value) => writePrefs({ launcher: value === true })}>
          {t("Show the tutor button on every page")}
        </CheckboxField>
        <CheckboxField checked={prefs.shareContext} onCheckedChange={(value) => writePrefs({ shareContext: value === true })}>
          {t("Share the current page title with the tutor")}
        </CheckboxField>
        <p className="text-(length:--type-label) text-muted-foreground pointer-coarse:hidden">{t("Open the tutor from anywhere with Ctrl+/ (⌘/ on Mac).")}</p>
        <Button variant="secondary" disabled={!chats} onClick={() => void tutorDb.threads.clear()}>
          {t("Delete all tutor chats ({count})", { count: chats ?? 0 })}
        </Button>
      </div>
    </Card>
  );
}
