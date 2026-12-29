import { describe, expect, it } from "vitest";
import { getInitials } from "@/components/meeting/types";

describe("smoke test: getInitials", () => {
  it("returns two-letter initials for a full name", () => {
    expect(getInitials("John Doe")).toBe("JD");
  });

  it("returns first two letters for a single name", () => {
    expect(getInitials("Alice")).toBe("AL");
  });

  it("returns '?' for blank or whitespace-only input", () => {
    expect(getInitials("   ")).toBe("?");
  });
});
