import type { BusyBlock, BusyTaskDto, TaskDto } from "@crm/shared";
import { ArrowRight, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { cn } from "../../components/ui/cn";
import { Dialog, DialogActions } from "../../components/ui/Dialog";
import { api } from "../../lib/api";
import { useInvalidateTasks, useMyId, useOverdueTasks } from "./api";
import { toBlocks } from "./availability";
import { groupByDay, isWaiting, slotForToday } from "./overdue";
import { addDays, addMonths, arParts, dayTitle, monthGrid, monthTitle, toHHMM, todayAr, toInstant } from "./time";

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];
const monthOf = (date: string) => `${date.slice(0, 7)}-01`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function ago(day: string, today: string): string {
  const days = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
  return days === 1 ? "ayer" : `hace ${days} días`;
}

/**
 * Aviso de tareas atrasadas en "Mi día": un botón rojo que solo aparece si quedó
 * algo abierto de días anteriores. Abre un mini calendario con esos días marcados
 * y la lista para resolverlas ahí mismo (finalizar o pasar a hoy).
 */
export function OverdueButton({ onOpenTask, onDone }: { onOpenTask: (id: string) => void; onDone: (message: string) => void }) {
  const overdue = useOverdueTasks();
  const [open, setOpen] = useState(false);
  const tasks = overdue.data ?? [];

  return (
    <>
      {tasks.length > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-red-600 px-3 text-xs font-semibold whitespace-nowrap text-white transition outline-none hover:bg-red-700 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:ring-offset-1"
        >
          <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-white" />
          {plural(tasks.length, "atrasada", "atrasadas")}
        </button>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Tareas atrasadas"
        description={tasks.length ? `${plural(tasks.length, "tarea quedó abierta", "tareas quedaron abiertas")} de días anteriores` : undefined}
        className="sm:max-w-md"
      >
        {open && <Panel tasks={tasks} onOpenTask={onOpenTask} onDone={onDone} />}
      </Dialog>
    </>
  );
}

function Panel({ tasks, onOpenTask, onDone }: { tasks: TaskDto[]; onOpenTask: (id: string) => void; onDone: (message: string) => void }) {
  const me = useMyId();
  const invalidate = useInvalidateTasks();
  const today = todayAr();
  const groups = groupByDay(tasks);
  const newest = groups[0]?.[0] ?? today;
  const oldest = groups.at(-1)?.[0] ?? today;

  const [month, setMonth] = useState(monthOf(newest));
  const [picked, setPicked] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const byDay = new Map(groups);
  // Si el día elegido ya quedó resuelto, se vuelve a mostrar todo.
  const day = picked && byDay.has(picked) ? picked : null;
  const shown = day ? groups.filter(([d]) => d === day) : groups;
  const shownTasks = shown.flatMap(([, list]) => list);

  /** Una acción a la vez; al terminar (bien o mal) se refresca todo. */
  const run = async (action: () => Promise<string>) => {
    setWorking(true);
    setError(null);
    try {
      onDone(await action());
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      await invalidate();
      setWorking(false);
    }
  };

  const finish = (t: TaskDto) =>
    run(async () => {
      await api.patch(`/api/tasks/${t.id}`, { status: "hecha" });
      return "Tarea finalizada";
    });

  /** Cada una a su misma hora de hoy; si se pisa, al próximo turno libre. */
  const moveToToday = (list: TaskDto[]) =>
    run(async () => {
      const busy = await api.get<BusyTaskDto[]>("/api/tasks/busy", { assigneeId: me, date: today });
      const blocks: BusyBlock[] = toBlocks(today, busy);
      const timeOf = (t: TaskDto) => arParts(t.startsAt ?? "").minutes;
      for (const t of [...list].sort((a, b) => timeOf(a) - timeOf(b))) {
        const slot = slotForToday(timeOf(t), t.durationMinutes, blocks);
        await api.patch(`/api/tasks/${t.id}`, { startsAt: toInstant(today, toHHMM(slot.start)), allowOverlap: !slot.free });
        blocks.push({ start: slot.start, end: slot.start + t.durationMinutes });
      }
      return list.length === 1 ? "Tarea pasada a hoy" : `${list.length} tareas pasadas a hoy`;
    });

  if (tasks.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">Estás al día: no quedó nada pendiente de días anteriores.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Días con tareas atrasadas">
        <div className="mb-2 flex items-center justify-between">
          <Button variant="ghost" size="sm" aria-label="Mes anterior" disabled={month <= monthOf(oldest)} onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeft size={16} aria-hidden />
          </Button>
          <span className="text-sm font-semibold">{monthTitle(month)}</span>
          <Button variant="ghost" size="sm" aria-label="Mes siguiente" disabled={month >= monthOf(today)} onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight size={16} aria-hidden />
          </Button>
        </div>
        <div className="grid grid-cols-7 justify-items-center gap-y-1 text-xs">
          {WEEKDAYS.map((w, i) => (
            <span key={i} aria-hidden className="pb-1 font-semibold text-slate-400">
              {w}
            </span>
          ))}
          {monthGrid(month).map((d) => {
            const list = byDay.get(d);
            const num = Number(d.slice(8));
            if (!list) {
              return (
                <span
                  key={d}
                  className={cn(
                    "flex size-9 items-center justify-center rounded-full tabular-nums",
                    monthOf(d) !== month ? "text-slate-300" : "text-slate-500",
                    d === today && "font-bold text-ink ring-1 ring-slate-300",
                  )}
                >
                  {num}
                </span>
              );
            }
            const waiting = list.every(isWaiting);
            const on = d === day;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                aria-label={`${dayTitle(d)}: ${plural(list.length, "atrasada", "atrasadas")}`}
                title={plural(list.length, "atrasada", "atrasadas")}
                onClick={() => setPicked(on ? null : d)}
                className={cn(
                  "relative flex size-9 items-center justify-center rounded-full font-bold tabular-nums transition outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
                  waiting
                    ? on
                      ? "bg-slate-500 text-white focus-visible:ring-slate-400"
                      : "bg-slate-200 text-slate-700 hover:bg-slate-300 focus-visible:ring-slate-400"
                    : on
                      ? "bg-red-600 text-white focus-visible:ring-red-400"
                      : "bg-red-100 text-red-700 hover:bg-red-200 focus-visible:ring-red-400",
                )}
              >
                {num}
                {list.length > 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full text-[10px] text-white ring-2 ring-white",
                      waiting ? "bg-slate-500" : "bg-red-600",
                    )}
                  >
                    {list.length > 9 ? "9+" : list.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-3 border-t border-line pt-3">
        {day && (
          <button type="button" onClick={() => setPicked(null)} className="self-start text-xs font-semibold text-brand hover:underline">
            ← Ver todas ({tasks.length})
          </button>
        )}
        {shown.map(([d, list]) => (
          <section key={d} className="flex flex-col gap-1.5">
            <h3 className="text-xs font-semibold text-slate-600">
              {dayTitle(d)} <span className="font-normal text-muted">· {ago(d, today)}</span>
            </h3>
            {list.map((t) => (
              <Row
                key={t.id}
                task={t}
                disabled={working}
                onOpen={() => onOpenTask(t.id)}
                onFinish={() => void finish(t)}
                onMove={() => void moveToToday([t])}
              />
            ))}
          </section>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {shownTasks.length > 1 && (
        <DialogActions>
          <Button variant="secondary" className="w-full" disabled={working} onClick={() => void moveToToday(shownTasks)}>
            <ArrowRight size={16} aria-hidden />
            {day ? `Pasar las ${shownTasks.length} de este día a hoy` : `Pasar las ${shownTasks.length} a hoy`}
          </Button>
        </DialogActions>
      )}
    </div>
  );
}

function Row({
  task: t,
  disabled,
  onOpen,
  onFinish,
  onMove,
}: {
  task: TaskDto;
  disabled: boolean;
  onOpen: () => void;
  onFinish: () => void;
  onMove: () => void;
}) {
  const waiting = isWaiting(t);
  return (
    <div
      className="flex items-center gap-1 rounded-[10px] bg-slate-50 py-1 pr-1 pl-3"
      style={{ boxShadow: `inset 4px 0 0 ${waiting ? "#94a3b8" : t.type.color}` }}
    >
      <button type="button" onClick={onOpen} title="Abrir la tarea" className="flex min-w-0 flex-1 flex-col py-1 text-left text-sm hover:text-brand">
        <span className="truncate">
          {t.client && <strong>{t.client.name} · </strong>}
          <span className={cn(!t.client && "font-semibold")}>{t.title}</span>
        </span>
        <span className="text-xs text-muted tabular-nums">
          {t.startsAt && arParts(t.startsAt).time} · {t.type.name}
          {waiting && " · esperando al cliente"}
        </span>
      </button>
      <Button variant="ghost" size="sm" disabled={disabled} onClick={onFinish} aria-label={`Finalizar: ${t.title}`} title="Marcar como finalizada" className="text-green-700 hover:bg-green-100">
        <Check size={16} aria-hidden />
      </Button>
      <Button variant="ghost" size="sm" disabled={disabled} onClick={onMove} aria-label={`Pasar a hoy: ${t.title}`} title="Pasar a hoy">
        <ArrowRight size={14} aria-hidden />
        Hoy
      </Button>
    </div>
  );
}
