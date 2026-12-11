"use client";

import { useEffect, useMemo, useRef } from "react";
import { AomiFrame } from "@aomi-labs/widget/frame";
import {
  AomiWalletKitProvider,
  ShellTransportProvider,
  createWidgetX402Client,
  useAomiWalletKit
} from "@aomi-labs/widget/host-composition";
import { useAomiRuntime } from "@aomi-labs/react";
import { monadTestnet } from "viem/chains";
import "@aomi-labs/widget/styles.css";
import { MONAD_TESTNET_CHAIN_ID } from "@/lib/network";
import { resolveAomiConfig, subscribeAomiPrompts, type AomiPublicConfig } from "@/lib/aomi";

/**
 * Aomi's packaged widget renders its children outside the chat runtime, so a
 * host prompt cannot call `sendMessage` from there. This frame is the same
 * guest setup (browser wallet, no provider SDK) with one bridge inside the
 * runtime. The EVM list is Monad Testnet only, which is what the network
 * control selects before anyone connects a wallet.
 */
export function AomiChat({
  onReady,
  onError,
  onSettled
}: {
  onReady: () => void;
  onError: (message: string | null) => void;
  onSettled: () => void;
}) {
  const config = resolveAomiConfig({
    baseUrl: process.env.NEXT_PUBLIC_AOMI_BASE_URL,
    agent: process.env.NEXT_PUBLIC_AOMI_AGENT,
    apiKey: process.env.NEXT_PUBLIC_AOMI_API_KEY
  });

  return (
    <AomiWalletKitProvider
      agent={config.agent}
      auth={false}
      wallets={{
        evm: { chains: [monadTestnet] },
        solana: false
      }}
      execution={{ aa: "off", sponsorship: { mode: "disabled" } }}
      account={{ mode: "aomi-backend", baseUrl: config.baseUrl, widgetAuth: { mode: "wallet" } }}
    >
      <AomiChatFrame config={config} onReady={onReady} onError={onError} onSettled={onSettled} />
    </AomiWalletKitProvider>
  );
}

function AomiChatFrame({
  config,
  onReady,
  onError,
  onSettled
}: {
  config: AomiPublicConfig;
  onReady: () => void;
  onError: (message: string | null) => void;
  onSettled: () => void;
}) {
  const walletKit = useAomiWalletKit();
  const { identity, signTypedData, switchChain, getAccountBearer } = walletKit;
  const agentTarget = useMemo(() => ({ agent: config.agent }), [config.agent]);
  const clientOptions = useMemo(
    () => ({
      ...(config.apiKey ? { apiKey: config.apiKey } : {}),
      x402: createWidgetX402Client({ identity, signTypedData, switchChain }),
      getAccountBearer
    }),
    [config.apiKey, getAccountBearer, identity, signTypedData, switchChain]
  );

  return (
    <ShellTransportProvider baseUrl={config.baseUrl} getBearer={getAccountBearer}>
      <AomiFrame.Root
        backendUrl={config.baseUrl}
        agent={config.agent}
        agentTarget={agentTarget}
        clientOptions={clientOptions}
        walletFamilies={["evm"]}
        walletPosition="footer"
        walletConnectLabel="Connect wallet"
        showSidebar
        defaultSidebarOpen
        persistThread={false}
        height="100%"
        width="100%"
        className="light"
      >
        <PromptBridge onReady={onReady} onError={onError} onSettled={onSettled} />
        <AomiFrame.Header showSidebarTrigger />
        <AomiFrame.Composer
          welcomeTitle="Ask about Monad Testnet"
          withControl
          controlBarProps={{ hideApiKey: true, hideWallet: true, hideModel: true, hideSafety: true }}
        />
      </AomiFrame.Root>
    </ShellTransportProvider>
  );
}

function PromptBridge({
  onReady,
  onError,
  onSettled
}: {
  onReady: () => void;
  onError: (message: string | null) => void;
  onSettled: () => void;
}) {
  const { sendMessage, setUser } = useAomiRuntime();
  const sendRef = useRef(sendMessage);
  sendRef.current = sendMessage;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  useEffect(() => {
    const pinChain = window.setTimeout(() => {
      setUser({ evm: { chain_id: MONAD_TESTNET_CHAIN_ID } });
    }, 0);
    onReadyRef.current();
    const unsubscribe = subscribeAomiPrompts((text) => {
      onErrorRef.current(null);
      void sendRef
        .current(text)
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : "Aomi couldn't send that message.";
          onErrorRef.current(message.slice(0, 180));
        })
        .finally(() => onSettledRef.current());
    });
    return () => {
      window.clearTimeout(pinChain);
      unsubscribe();
    };
  }, [setUser]);

  return null;
}
