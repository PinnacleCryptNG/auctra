import { describe, expect, it } from "vitest";
import { AOMI_DEFAULT_AGENT, AOMI_DEFAULT_BASE_URL, AOMI_STARTERS, resolveAomiConfig } from "@/lib/aomi";
import { MONAD_TESTNET_CHAIN_ID } from "@/lib/network";
import { MONAD_TESTNET_USDC_ADDRESS } from "@/lib/usdc";

describe("resolveAomiConfig", () => {
  it("stays on public guest chat when the env values are empty", () => {
    expect(resolveAomiConfig({ baseUrl: "  ", agent: "", apiKey: " " })).toEqual({
      baseUrl: AOMI_DEFAULT_BASE_URL,
      agent: AOMI_DEFAULT_AGENT
    });
  });

  it("accepts an absolute base URL, an agent id, and a key", () => {
    expect(
      resolveAomiConfig({
        baseUrl: "https://aomi.example/",
        agent: "auctra/helper",
        apiKey: " agent-key "
      })
    ).toEqual({
      baseUrl: "https://aomi.example",
      agent: "auctra/helper",
      apiKey: "agent-key"
    });
  });

  it("ignores a base URL or agent that the widget would reject", () => {
    expect(resolveAomiConfig({ baseUrl: "not a url", agent: "main", apiKey: "" })).toEqual({
      baseUrl: AOMI_DEFAULT_BASE_URL,
      agent: AOMI_DEFAULT_AGENT
    });
  });
});

describe("Aomi starters", () => {
  it("sends five Monad Testnet prompts, including a simulated USDC transfer", () => {
    expect(AOMI_STARTERS).toHaveLength(5);
    expect(new Set(AOMI_STARTERS.map((starter) => starter.id)).size).toBe(5);
    for (const starter of AOMI_STARTERS) {
      expect(starter.label.length).toBeGreaterThan(0);
      expect(starter.message).toContain(`chain ${MONAD_TESTNET_CHAIN_ID}`);
      expect(starter.message).toContain("Monad Testnet");
    }
    expect(AOMI_STARTERS.map((starter) => starter.id)).toEqual(["balance", "simulate", "schedule", "gas", "faucet"]);
    expect(AOMI_STARTERS.find((starter) => starter.id === "simulate")?.message).toContain(MONAD_TESTNET_USDC_ADDRESS);
  });
});
