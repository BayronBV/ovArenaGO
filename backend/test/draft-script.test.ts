import { describe, expect, it } from "vitest";
import { draftAt } from "../src/sources/mock/script.js";

describe("draft script", () => {
  it("moves the first ban from hover to locked", () => {
    const hovering = draftAt(2.3, 0);
    expect(hovering.phase).toBe("BAN_PICK");
    expect(hovering.bans.ORDER[0]).toMatchObject({
      status: "hovering",
      championId: 122,
      isInProgress: true,
    });
    const locked = draftAt(2.8, 0);
    expect(locked.bans.ORDER[0]).toMatchObject({ status: "locked", championId: 122 });
    expect(locked.picks.ORDER[2]?.spell1Id).toBe(4);
  });
});
