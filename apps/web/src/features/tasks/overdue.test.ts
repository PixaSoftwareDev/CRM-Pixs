import type { TaskDto } from "@crm/shared";
import { describe, expect, it } from "vitest";
import { groupByDay, slotForToday } from "./overdue";

const task = (id: string, startsAt: string) => ({ id, startsAt }) as TaskDto;

describe("groupByDay", () => {
  it("agrupa por día de Argentina, el más reciente primero y por hora adentro", () => {
    const groups = groupByDay([
      task("a", "2026-11-25T18:00:00.000Z"),
      task("b", "2026-11-26T15:00:00.000Z"),
      task("c", "2026-11-26T12:00:00.000Z"),
      // 01:30 UTC del 27 son las 22:30 del 26 en Argentina.
      task("d", "2026-11-27T01:30:00.000Z"),
    ]);
    expect(groups.map(([day, list]) => [day, list.map((t) => t.id)])).toEqual([
      ["2026-11-26", ["c", "b", "d"]],
      ["2026-11-25", ["a"]],
    ]);
  });
});

describe("slotForToday", () => {
  const busy = [{ start: 600, end: 690 }]; // 10:00–11:30

  it("mantiene la hora si está libre", () => {
    expect(slotForToday(540, 60, busy)).toEqual({ start: 540, free: true });
  });

  it("si se pisa, va al próximo turno libre", () => {
    expect(slotForToday(600, 60, busy)).toEqual({ start: 690, free: true });
    expect(slotForToday(570, 60, busy)).toEqual({ start: 690, free: true });
  });

  it("sin lugar en lo que queda del día, queda en su hora (encima)", () => {
    expect(slotForToday(600, 60, [{ start: 0, end: 1440 }])).toEqual({ start: 600, free: false });
  });
});
