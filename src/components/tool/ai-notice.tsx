"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

const KEY = "omnidesk-ai-consent";
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => sessionStorage.getItem(KEY) === "yes";

/** Consent lasts for this browser tab and is shared by every AI screen. */
export function useAiConsent() {
  const agreed = useSyncExternalStore(subscribe, read, () => false);
  const setAgreed = (value: boolean) => {
    sessionStorage.setItem(KEY, value ? "yes" : "no");
    listeners.forEach((listener) => listener());
  };
  return [agreed, setAgreed] as const;
}

export function AiNotice({ agreed, onChange }: { agreed: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex gap-3 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={agreed} onChange={(e) => onChange(e.target.checked)} />
      <span>
        I agree that this content is sent to Google Gemini. On the free tier Google may use it to improve its products,
        so I will not include confidential or personal information. <Link href="/privacy" className="text-primary underline">Details</Link>
      </span>
    </label>
  );
}
