/**
 * Rutas HTTP de Tareas, tipos de tarea y equipo. Todas exigen sesión.
 */
import { idParams, taskBusyQuery, taskCommentCreate, taskCreate, taskRangeQuery, taskTypeCreate, taskUpdate } from "@crm/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { db } from "../../lib/db";
import { access, requireArea, requireUser, sessionOf } from "../auth/guard";
import * as service from "./service";

export const taskRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook("onRequest", requireUser);
  app.addHook("onRequest", requireArea("tareas"));

  app.get("/api/team", { config: { access: "any" } }, () => service.listTeam(db));

  // ─── Tareas ──────────────────────────────────────────────────────────────
  app.get("/api/tasks", { schema: { querystring: taskRangeQuery } }, (req) =>
    service.listTasksInRange(db, req.query),
  );

  app.get("/api/tasks/unscheduled", () => service.listUnscheduled(db));

  /** Atrasadas de quien está logueado: de días anteriores y todavía abiertas. */
  app.get("/api/tasks/overdue", (req) => service.listOverdue(db, sessionOf(req).user.id));

  /** Horarios ocupados de una persona en un día (para ofrecer solo turnos libres). */
  app.get("/api/tasks/busy", { schema: { querystring: taskBusyQuery } }, (req) => service.listBusy(db, req.query));

  app.post("/api/tasks", { schema: { body: taskCreate } }, async (req, reply) => {
    const task = await service.createTask(db, sessionOf(req).user.id, req.body);
    return reply.status(201).send(task);
  });

  app.get("/api/tasks/:id", { schema: { params: idParams } }, (req) => service.getTask(db, req.params.id));

  app.patch("/api/tasks/:id", { schema: { params: idParams, body: taskUpdate } }, async (req, reply) => {
    await service.updateTask(db, sessionOf(req).user.id, req.params.id, req.body);
    return reply.status(204).send();
  });

  app.post(
    "/api/tasks/:id/comments",
    { schema: { params: idParams, body: taskCommentCreate } },
    async (req, reply) => {
      return reply.status(201).send(await service.addComment(db, sessionOf(req).user.id, req.params.id, req.body));
    },
  );

  // ─── Tipos ───────────────────────────────────────────────────────────────
  app.get("/api/task-types", { config: { access: "any" } }, () => service.listTaskTypes(db));

  app.post("/api/task-types", { config: { access: access("tareas", "manage") }, schema: { body: taskTypeCreate } }, async (req, reply) => {
    const type = await service.createTaskType(db, req.body);
    return reply.status(201).send(type);
  });

  app.delete("/api/task-types/:id", { config: { access: access("tareas", "manage") }, schema: { params: idParams } }, async (req, reply) => {
    await service.deleteTaskType(db, req.params.id);
    return reply.status(204).send();
  });
};
