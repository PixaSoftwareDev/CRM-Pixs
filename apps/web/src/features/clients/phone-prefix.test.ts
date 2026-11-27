import { describe, expect, it } from "vitest";
import { contactInput, PHONE_PREFIX } from "@crm/shared";

describe("prefijo de teléfono", () => {
  const base = { name: "Sol Cabrera", isDecisionMaker: false, handlesPayments: false, handlesSupport: false };

  it("solo el prefijo, sin número, se guarda como sin teléfono", () => {
    expect(contactInput.parse({ ...base, phone: PHONE_PREFIX }).phone).toBeNull();
    expect(contactInput.parse({ ...base, phone: "+54 9" }).phone).toBeNull();
  });

  it("con número se guarda entero", () => {
    expect(contactInput.parse({ ...base, phone: "+5493537662117" }).phone).toBe("+5493537662117");
  });
});
