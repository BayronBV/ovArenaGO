import { describe, expect, it } from "vitest";
import { sumItemGold } from "../src/sources/live/gold.js";

describe("sumItemGold", () => {
  const totals = new Map<number, number>([
    [1001, 300],
    [2003, 50],
  ]);

  it("sums Data Dragon totals and ignores empty slots", () => {
    const result = sumItemGold(
      [
        { itemId: 1001, count: 1 },
        { itemId: 2003, count: 2 },
        { itemId: 0, count: 1, price: 999 },
      ],
      totals,
    );
    expect(result.total).toBe(400);
    expect(result.unknownItemIds).toEqual([]);
  });

  it("falls back to the live client price for unknown items", () => {
    const result = sumItemGold([{ itemId: 9999, count: 1, price: 111 }], totals);
    expect(result.total).toBe(111);
    expect(result.unknownItemIds).toEqual([9999]);
  });
});
