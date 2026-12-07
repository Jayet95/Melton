import { describe, expect, it } from "vitest";

import { cleanCustomerUpdate } from "../routes/account";
import { safeNext } from "./customer-auth";
import { HttpError } from "./http";

describe("customer accounts", () => {
  it("only returns to same-site paths after sign-in", () => {
    expect(safeNext("/checkout")).toBe("/checkout");
    expect(safeNext("/account?tab=orders")).toBe("/account?tab=orders");
    expect(safeNext("//evil.example")).toBe("/account");
    expect(safeNext("https://evil.example")).toBe("/account");
    expect(safeNext(null)).toBe("/account");
  });

  it("normalizes the profile and rejects a bad mobile number", () => {
    const u = cleanCustomerUpdate({ name: "  יוסי כהן ", phone: "052-1234567", taxId: "51-234567-8", company: "", addresses: [{ id: "", label: "", city: "לוד", address: "המחקר 12", notes: "" }, { id: "x", label: "ריק", city: "", address: "", notes: "" }] });
    expect(u.name).toBe("יוסי כהן");
    expect(u.phone).toBe("0521234567");
    expect(u.taxId).toBe("512345678");
    expect(u.addresses).toHaveLength(1);
    expect(u.addresses[0]?.id).toMatch(/^a-/);
    expect(() => cleanCustomerUpdate({ phone: "03-5551234" })).toThrow(HttpError);
    expect(cleanCustomerUpdate({}).phone).toBe("");
  });
});
