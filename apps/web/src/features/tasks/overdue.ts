/**
 * Tareas atrasadas (de días anteriores, todavía abiertas): agrupado por día y
 * el horario que le toca a una tarea cuando se pasa a hoy.
 */
import { type BusyBlock, daySlots, firstOverlap, SLOT_DAY_END, SLOT_STEP, type TaskDto } from "@crm/shared";
import { arParts } from "./time";

/** Día → sus atrasadas, del más reciente al más viejo; dentro del día, por hora. */
export function groupByDay(tasks: readonly TaskDto[]): [day: string, tasks: TaskDto[]][] {
  const days = new Map<string, TaskDto[]>();
  for (const t of tasks) {
    if (!t.startsAt) continue;
    const day = arParts(t.startsAt).date;
    days.set(day, [...(days.get(day) ?? []), t]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, list]) => [day, list.sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""))]);
}

/** "Esperando al cliente" no depende de uno: se muestra en gris, no en rojo. */
export const isWaiting = (t: TaskDto) => t.status === "esperando";

/**
 * Horario de hoy para una tarea que se pasa: su misma hora si está libre; si se
 * pisa, el próximo turno libre del día; si no queda ninguno, su hora igual
 * (`free: false` → se agenda encima).
 */
export function slotForToday(preferred: number, duration: number, busy: readonly BusyBlock[]): { start: number; free: boolean } {
  if (!firstOverlap(busy, preferred, preferred + duration)) return { start: preferred, free: true };
  const from = Math.ceil(preferred / SLOT_STEP) * SLOT_STEP;
  const next = daySlots(busy, { duration, from, to: SLOT_DAY_END }).find((s) => !s.blockedBy);
  return next ? { start: next.start, free: true } : { start: preferred, free: false };
}
