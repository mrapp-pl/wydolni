import { describe, expect, it } from "vitest";
import { readLimited } from "./body-limit";

function streamOf(chunks: number[]): { stream: ReadableStream<Uint8Array>; pulled: () => number; cancelled: () => boolean } {
  let index = 0;
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      const size = chunks[index++];
      if (size === undefined) controller.close();
      else controller.enqueue(new Uint8Array(size).fill(7));
    },
    cancel() {
      cancelled = true;
    },
  });
  return { stream, pulled: () => index, cancelled: () => cancelled };
}

describe("readLimited", () => {
  it("skleja kawałki do limitu włącznie", async () => {
    const { stream } = streamOf([3, 4, 3]);
    const bytes = await readLimited(stream, 10);
    expect(bytes?.length).toBe(10);
    expect(bytes?.every((b) => b === 7)).toBe(true);
  });

  it("przerywa po przekroczeniu limitu i nie czyta reszty strumienia", async () => {
    const { stream, pulled, cancelled } = streamOf([6, 6, 6, 6, 6]);
    expect(await readLimited(stream, 10)).toBeNull();
    expect(pulled()).toBe(2);
    expect(cancelled()).toBe(true);
  });

  it("brak ciała = pusty wynik", async () => {
    expect(await readLimited(null, 10)).toEqual(new Uint8Array(0));
  });
});
