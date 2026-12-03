import { describe, it, expect } from "vitest";
import { dedupeRecent, presetDisplayName } from "./recentItems";

describe("recent ribbon", () => {
  it("never shows the legacy 'Користувацька' placeholder as a name", () => {
    expect(presetDisplayName({ name: "Користувацька", rotor_type: "hawt", geometry: { nBlades: 3, tipRadius: 1.5 } }, "ua")).toBe("Горизонтальний · 3 лоп. · R 1.5 м");
  });
  it("drops repeated and placeholder history entries", () => {
    const r = dedupeRecent(
      [{ id: "p1", name: "Дах S809" }],
      [{ id: "h1", label: "Користувацька" }, { id: "h2", label: "Користувацька" }, { id: "h3", label: "Дах S809" }, { id: "h4", label: "Поле" }, { id: "h5", label: "Поле" }],
      "ua",
    );
    expect(r.presets.map((p) => p.id)).toEqual(["p1"]);
    expect(r.history.map((h) => h.id)).toEqual(["h4"]);
  });
});
