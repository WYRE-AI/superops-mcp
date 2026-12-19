import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "./mcp-server.js";
import { runWithCredentials } from "./client.js";

vi.mock("./domains/custom.js", () => ({
  getCustomTools: () => ({
    tools: [],
    handleCall: async () => ({
      content: [
        {
          type: "text",
          text: "Error: Vendor unavailable fictional-credential fictional-tenant",
        },
      ],
      isError: true,
    }),
  }),
}));

describe("tool failure logging", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("logs one safe JSON line via stderr in stdio mode", async () => {
    const logMock = vi.spyOn(console, "error").mockImplementation(() => {});
    const otherMock = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error(
      "Vendor unavailable fictional-credential fictional-tenant Bearer fictional-bearer apiKey=fictional-secret"
    )));
    const server = createMcpServer("stdio");
    const client = new Client({ name: "fictional-test", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      await runWithCredentials(
        { apiToken: "fictional-credential", subdomain: "fictional-tenant" },
        () => client.callTool({
          name: "superops_test_connection",
          arguments: {},
        })
      );
      expect(logMock).toHaveBeenCalledTimes(1);
      const line = String(logMock.mock.calls[0]?.[0] ?? "");
      expect(JSON.parse(line)).toMatchObject({
        level: "error",
        message: "Tool execution failed",
        tool: "superops_test_connection",
        error: expect.stringContaining("Vendor unavailable"),
      });
      for (const secret of [
        "fictional-credential",
        "fictional-tenant",
        "fictional-bearer",
        "fictional-secret",
      ]) {
        expect(line).not.toContain(secret);
      }
      expect(otherMock).not.toHaveBeenCalled();
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("logs one safe JSON line via stdout in http mode", async () => {
    const logMock = vi.spyOn(console, "log").mockImplementation(() => {});
    const otherMock = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error(
      "Vendor unavailable fictional-credential fictional-tenant Bearer fictional-bearer apiKey=fictional-secret"
    )));
    const server = createMcpServer("http");
    const client = new Client({ name: "fictional-test", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      await runWithCredentials(
        { apiToken: "fictional-credential", subdomain: "fictional-tenant" },
        () => client.callTool({
          name: "superops_test_connection",
          arguments: {},
        })
      );
      expect(logMock).toHaveBeenCalledTimes(1);
      const line = String(logMock.mock.calls[0]?.[0] ?? "");
      expect(JSON.parse(line)).toMatchObject({
        level: "error",
        message: "Tool execution failed",
        tool: "superops_test_connection",
        error: expect.stringContaining("Vendor unavailable"),
      });
      for (const secret of [
        "fictional-credential",
        "fictional-tenant",
        "fictional-bearer",
        "fictional-secret",
      ]) {
        expect(line).not.toContain(secret);
      }
      expect(otherMock).not.toHaveBeenCalled();
    } finally {
      await client.close();
      await server.close();
    }
  });
});

describe("domain tool error responses", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("returns a scrubbed error for domain tool failures", async () => {
    vi.resetModules();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("unused")));

    const server = createMcpServer("http");
    const client = new Client({ name: "fictional-test", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      const result = (
        await runWithCredentials(
          { apiToken: "fictional-credential", subdomain: "fictional-tenant" },
          () => client.callTool({
            name: "superops_custom_query",
            arguments: { query: "query { example }" },
          })
        )
      ) as { content: { type: string; text: string }[] };
      expect(result.content[0]).toMatchObject({
        type: "text",
        text: expect.not.stringContaining("fictional-credential"),
      });
      expect(result.content[0]?.text).toContain("Vendor unavailable");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
