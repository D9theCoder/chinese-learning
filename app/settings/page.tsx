import { Suspense } from "react";
import { SettingsPage } from "@/components/settings/SettingsPage";
export default function Page() {
  // The open section lives in the URL (?section=), which a prerendered page reads in the browser.
  return (
    <Suspense fallback={null}>
      <SettingsPage />
    </Suspense>
  );
}
export const metadata = { title: "Settings & your data" };
