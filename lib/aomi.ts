import { MONAD_TESTNET_USDC_ADDRESS } from "@/lib/usdc";
import { MONAD_TESTNET_CHAIN_ID } from "@/lib/network";

/** Public Aomi guest chat. Empty env values stay on this default. */
export const AOMI_DEFAULT_BASE_URL = "https://aomi.chat";
export const AOMI_DEFAULT_AGENT = "aomi/main";

const AGENT_ID = /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/;

export type AomiPublicConfig = {
  baseUrl: string;
  agent: string;
  /** Set only when the host passes a non-empty key. Guest chat leaves it unset. */
  apiKey?: string;
};

/**
 * Reads the public Aomi settings. Invalid or empty values fall back to guest
 * chat on the public agent, so a blank `.env` still opens the panel.
 */
export function resolveAomiConfig(env: {
  baseUrl?: string | null;
  agent?: string | null;
  apiKey?: string | null;
}): AomiPublicConfig {
  const agent = env.agent?.trim() ?? "";
  const apiKey = env.apiKey?.trim() ?? "";
  return {
    baseUrl: normalizeBaseUrl(env.baseUrl),
    agent: AGENT_ID.test(agent) ? agent : AOMI_DEFAULT_AGENT,
    ...(apiKey ? { apiKey } : {})
  };
}

function normalizeBaseUrl(value?: string | null) {
  const trimmed = (value?.trim() ?? "").replace(/\/+$/, "");
  if (!trimmed || !/^https?:\/\/[^/]/.test(trimmed)) return AOMI_DEFAULT_BASE_URL;
  try {
    return URL.canParse(trimmed) ? trimmed : AOMI_DEFAULT_BASE_URL;
  } catch {
    return AOMI_DEFAULT_BASE_URL;
  }
}

export type AomiStarter = {
  id: string;
  label: string;
  message: string;
};

const CHAIN = `Monad Testnet (chain ${MONAD_TESTNET_CHAIN_ID})`;

/** One-click prompts. Each `message` is sent to Aomi as a real turn. */
export const AOMI_STARTERS: readonly AomiStarter[] = [
  {
    id: "balance",
    label: "Check my testnet balance",
    message: `Check my MON and test USDC balance on ${CHAIN}. If no wallet is connected yet, say what connecting one will let you read. Do not send a transaction.`
  },
  {
    id: "simulate",
    label: "Simulate a 1 USDC transfer",
    message: `Simulate sending 1 test USDC on ${CHAIN} to 0x71C0ffee2541f0b3d9e8a7c6b5a4d3e2f1A0b92A. The test USDC contract is ${MONAD_TESTNET_USDC_ADDRESS}. Show the transfer you would prepare, and do not broadcast it.`
  },
  {
    id: "schedule",
    label: "Prepare a Friday save",
    message: `Prepare a weekly save of 20 test USDC on ${CHAIN}, every Friday at 18:00 UTC, to a savings wallet. Show the amount, asset, network and schedule. Nothing should send until I confirm.`
  },
  {
    id: "gas",
    label: "Check gas and status",
    message: `What is the current gas price on ${CHAIN}, and is the network producing blocks right now? Reply with the figures you can read. Do not send a transaction.`
  },
  {
    id: "faucet",
    label: "How do I get test funds?",
    message: `How do I get test MON for gas and Circle test USDC on ${CHAIN} so a scheduled USDC payment can run? Name the faucets and the exact network.`
  }
];

/** Opens the Ask Aomi panel. Safe to call from any client component. */
export const ASK_AOMI_EVENT = "auctra:open-ask-aomi";

export function openAskAomi() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(ASK_AOMI_EVENT));
}

type PromptListener = (text: string) => void;

let promptListener: PromptListener | null = null;
let pendingPrompt: string | null = null;

/** Sends a user message into the mounted Aomi runtime, or queues it until then. */
export function requestAomiPrompt(text: string) {
  const message = text.trim();
  if (!message) return;
  if (promptListener) promptListener(message);
  else pendingPrompt = message;
}

export function subscribeAomiPrompts(listener: PromptListener) {
  promptListener = listener;
  const queued = pendingPrompt;
  pendingPrompt = null;
  if (queued) queueMicrotask(() => listener(queued));
  return () => {
    if (promptListener === listener) promptListener = null;
  };
}
