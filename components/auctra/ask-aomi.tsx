"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Component, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { IconSend, IconX } from "@/components/ui/icons";
import { AOMI_STARTERS, ASK_AOMI_EVENT, openAskAomi, requestAomiPrompt } from "@/lib/aomi";
import { ChainChip } from "./chain-chip";

const AomiChat = dynamic(() => import("./aomi-chat").then((mod) => mod.AomiChat), {
  ssr: false,
  loading: () => <p className="px-4 py-6 text-secondary">Opening Aomi…</p>
});

type ButtonVariant = "primary" | "secondary" | "on-dark";
type ButtonSize = "sm" | "md" | "lg";

/** Opens the Ask Aomi panel. Use anywhere a server page needs the trigger. */
export function AskAomiButton({
  variant = "primary",
  size = "md",
  className = ""
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <Button variant={variant} size={size} className={className} icon={<IconSend />} onClick={openAskAomi} aria-haspopup="dialog">
      Ask Aomi
    </Button>
  );
}

/**
 * Site-wide Ask Aomi launcher and panel. Chat is guest mode: the widget
 * loads with no API key and no wallet. The sidebar connect control is for
 * signing, which is why the prompts can be sent immediately.
 */
export function AskAomi() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const docked = pathname.startsWith("/dashboard");
  // The home page already has Ask Aomi in the hero (and in the header from 640px).
  // A floating button there sits on top of the example card.

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(ASK_AOMI_EVENT, onOpen);
    return () => window.removeEventListener(ASK_AOMI_EVENT, onOpen);
  }, []);

  return (
    <>
      {open ? <AskAomiPanel onClose={() => setOpen(false)} /> : null}
      {open || pathname === "/" ? null : (
        <Button
          icon={<IconSend />}
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className={`fixed right-4 z-30 shadow-[var(--shadow-card)] ${
            docked
              ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-5"
              : "bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
          }`}
        >
          Ask Aomi
        </Button>
      )}
    </>
  );
}

function AskAomiPanel({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [onClose]);

  function send(id: string, message: string) {
    if (!ready || pendingId) return;
    setError(null);
    setPendingId(id);
    requestAomiPrompt(message);
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" className="absolute inset-0 bg-obsidian/45" aria-label="Close Ask Aomi" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="auctra-aomi relative flex h-dvh w-full max-w-[42rem] min-w-0 flex-col overflow-hidden bg-surface shadow-[var(--shadow-overlay)] outline-none sm:border-l sm:border-line"
      >
        <header className="flex items-start gap-3 border-b border-line px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-5">
          <div className="grid min-w-0 flex-1 gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={titleId} className="text-h2">
                Ask Aomi
              </h2>
              <ChainChip />
            </div>
            <p className="text-secondary">
              Chat starts without a wallet or an API key. Connect a wallet from Aomi&apos;s sidebar only when a transfer needs your signature.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-cloud hover:text-ink"
          >
            <IconX />
            <span className="sr-only">Close</span>
          </button>
        </header>

        <div className="border-b border-line px-4 py-3 sm:px-5">
          <p className="text-meta">Try one</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {AOMI_STARTERS.map((starter) => {
              const active = pendingId === starter.id;
              return (
                <li key={starter.id} className="max-w-full">
                  <button
                    type="button"
                    disabled={!ready || pendingId !== null}
                    aria-label={`Send to Aomi: ${starter.label}`}
                    onClick={() => send(starter.id, starter.message)}
                    className="max-w-full rounded-full border border-line bg-cloud/50 px-3 py-2 text-left text-sm text-ink transition-colors hover:border-obsidian/30 hover:bg-cloud disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {active ? "Sending…" : starter.label}
                  </button>
                </li>
              );
            })}
          </ul>
          {error ? (
            <p role="alert" className="mt-2 text-sm text-danger-ink">
              {error}
            </p>
          ) : null}
        </div>

        <div className="min-h-0 flex-1">
          <AomiErrorBoundary>
            <AomiChat
              onReady={() => setReady(true)}
              onSettled={() => setPendingId(null)}
              onError={setError}
            />
          </AomiErrorBoundary>
        </div>
      </div>
    </div>
  );
}

class AomiErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[auctra] Aomi failed to open", error);
  }

  render() {
    if (this.state.failed) {
      return (
        <p role="alert" className="px-4 py-6 text-secondary">
          Aomi couldn&apos;t open in this browser. Close the panel and try again.
        </p>
      );
    }
    return this.props.children;
  }
}
