// Tests of the page's requests, with fetch replaced by a fake server.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchNextGeneration,
  fetchReadCells,
  fetchSetup,
  fetchWriteCells,
} from "../../src/conway/web/page/life-server.js";

/** Replace fetch with one that answers every request with the status and body. */
function answerWith(status, body) {
  const fake = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal("fetch", fake);
  return fake;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("life server", () => {
  it("asks for the setup with a GET and returns its answer", async () => {
    const fake = answerWith(200, JSON.stringify({ limits: {}, patterns: [] }));
    expect(await fetchSetup()).toEqual({ limits: {}, patterns: [] });
    expect(fake).toHaveBeenCalledWith("/api/setup", {});
  });

  it("posts the grid as JSON for the next generation", async () => {
    const answer = { cells: [[1, 2]], born_outside: false };
    const fake = answerWith(200, JSON.stringify(answer));
    expect(await fetchNextGeneration(10, 12, [[3, 4]])).toEqual(answer);
    const [path, options] = /** @type {any} */ (fake.mock.calls[0]);
    expect(path).toBe("/api/next-generation");
    expect(options.method).toBe("POST");
    expect(options.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(String(options.body))).toEqual({
      width: 10,
      height: 12,
      cells: [[3, 4]],
    });
  });

  it("a refusal throws the server's own message", async () => {
    answerWith(400, JSON.stringify({ error: "The width must be from 10 to 500." }));
    await expect(fetchNextGeneration(5, 10, [])).rejects.toThrow(
      "The width must be from 10 to 500.",
    );
  });

  it("a failure without a JSON message throws the status", async () => {
    answerWith(502, "Bad gateway");
    await expect(fetchSetup()).rejects.toThrow("status 502");
  });

  it("a server that does not answer throws a plain message", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(fetchSetup()).rejects.toThrow("did not answer");
  });

  it("posts text to read cells and cells to write text", async () => {
    const fake = answerWith(200, JSON.stringify({ cells: [[1, 2]] }));
    expect(await fetchReadCells(10, 12, "(1, 2)")).toEqual({ cells: [[1, 2]] });
    answerWith(200, JSON.stringify({ text: "(1, 2)\n" }));
    expect(await fetchWriteCells([[1, 2]])).toEqual({ text: "(1, 2)\n" });
    const [path, options] = /** @type {any} */ (fake.mock.calls[0]);
    expect(path).toBe("/api/read-cells");
    expect(JSON.parse(String(options.body))).toEqual({
      width: 10,
      height: 12,
      text: "(1, 2)",
    });
  });
});
