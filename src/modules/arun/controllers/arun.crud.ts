import type { Request, Response } from "express";
import { eq, sql, type AnyColumn } from "drizzle-orm";
import type { PgTableWithColumns } from "drizzle-orm/pg-core";
import { arunDb } from "../db/client.js";
import * as schema from "../db/schema.js";
import type { AuthenticatedArunRequest } from "../auth/jwt.js";
import { safeWaitUntil } from "../../../lib/waitUntil.js";
import { fetchWithTimeout } from "../../../lib/http.js";
import { getCoreEnv } from "../../../config/core-env.js";

/** Record an audit log entry asynchronously without blocking the response. */
export async function logAudit(
  userId: string | undefined,
  action: string,
  entity: string,
  entityId?: string,
  details?: Record<string, unknown>,
  ipAddress?: string
) {
  safeWaitUntil(
    (async () => {
      try {
        await arunDb.insert(schema.auditLog).values({
          userId: userId || null,
          action,
          entity,
          entityId: entityId || null,
          details: details || null,
          ipAddress: ipAddress || null,
        });
      } catch (err) {
        console.warn("[auditLog] Failed to record audit log:", err);
      }
    })()
  );
}

/** Notify the frontend client to revalidate ISR/cached pages after admin mutations. */
export function triggerClientRevalidation() {
  const coreEnv = getCoreEnv();
  if (!coreEnv.ARUN_CLIENT_REVALIDATE_URL) return;

  safeWaitUntil(
    fetchWithTimeout(coreEnv.ARUN_CLIENT_REVALIDATE_URL, {
      method: "POST",
      headers: {
        "x-revalidate-secret": coreEnv.REVALIDATE_SECRET,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ paths: ["/", "/projects", "/admin"] }),
      timeoutMs: 4000,
    }).catch((err) => console.warn("[Revalidate] Client webhook failed:", err))
  );
}

export function parsePagination(req: Request) {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

/** Query a Drizzle table with standard pagination envelope. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function paginatedQuery(table: PgTableWithColumns<any>, orderByExpr: any, req: Request) {
  const { page, limit, offset } = parsePagination(req);
  const [items, countRows] = await Promise.all([
    arunDb.select().from(table).orderBy(orderByExpr).limit(limit).offset(offset),
    arunDb.select({ count: sql<number>`count(*)::int` }).from(table),
  ]);
  const total = countRows[0]?.count ?? items.length;
  return {
    items,
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

interface CrudConfig {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: PgTableWithColumns<any>;
  entity: string;
  singularKey: string;
  orderBy: AnyColumn | ReturnType<typeof sql>;
  hasUpdatedAt?: boolean;
}

/** Generate standard list / getById / create / update / remove handlers for an admin entity. */
export function createCrudHandlers(config: CrudConfig) {
  const { table, entity, singularKey, orderBy, hasUpdatedAt = true } = config;

  return {
    async list(req: Request, res: Response) {
      try {
        const result = await paginatedQuery(table, orderBy, req);
        res.json({ success: true, ...result });
      } catch (err) {
        res.status(500).json({ success: false, error: (err as Error).message });
      }
    },

    async getById(req: Request, res: Response) {
      try {
        const [row] = await arunDb.select().from(table).where(eq(table.id, req.params.id)).limit(1);
        if (!row) {
          res.status(404).json({ success: false, error: `${entity} not found` });
          return;
        }
        res.json({ success: true, [singularKey]: row, item: row });
      } catch (err) {
        res.status(500).json({ success: false, error: (err as Error).message });
      }
    },

    async create(req: Request, res: Response) {
      const admin = (req as AuthenticatedArunRequest).adminUser;
      try {
        const [created] = await arunDb.insert(table).values(req.body).returning();
        await logAudit(admin?.userId, `CREATE_${entity.toUpperCase()}`, entity, created?.id, req.body, req.ip);
        triggerClientRevalidation();
        res.status(201).json({ success: true, [singularKey]: created, item: created });
      } catch (err) {
        res.status(400).json({ success: false, error: (err as Error).message });
      }
    },

    async update(req: Request, res: Response) {
      const admin = (req as AuthenticatedArunRequest).adminUser;
      try {
        const values = hasUpdatedAt ? { ...req.body, updatedAt: new Date() } : req.body;
        const [updated] = await arunDb
          .update(table)
          .set(values)
          .where(eq(table.id, req.params.id))
          .returning();
        if (!updated) {
          res.status(404).json({ success: false, error: `${entity} not found` });
          return;
        }
        await logAudit(admin?.userId, `UPDATE_${entity.toUpperCase()}`, entity, req.params.id, req.body, req.ip);
        triggerClientRevalidation();
        res.json({ success: true, [singularKey]: updated, item: updated });
      } catch (err) {
        res.status(400).json({ success: false, error: (err as Error).message });
      }
    },

    async remove(req: Request, res: Response) {
      const admin = (req as AuthenticatedArunRequest).adminUser;
      try {
        await arunDb.delete(table).where(eq(table.id, req.params.id));
        await logAudit(admin?.userId, `DELETE_${entity.toUpperCase()}`, entity, req.params.id, {}, req.ip);
        triggerClientRevalidation();
        res.json({ success: true, message: `${entity} deleted` });
      } catch (err) {
        res.status(400).json({ success: false, error: (err as Error).message });
      }
    },
  };
}

/** Batch-update sortOrder for reorderable admin collections. */
export async function handleReorder(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: PgTableWithColumns<any>,
  entity: string,
  req: Request,
  res: Response
) {
  const admin = (req as AuthenticatedArunRequest).adminUser;
  const rawItems: Array<{ id: string; sortOrder?: number }> = Array.isArray(req.body?.items)
    ? req.body.items
    : Array.isArray(req.body?.order)
      ? req.body.order.map((id: string, idx: number) => ({ id, sortOrder: idx }))
      : [];

  if (rawItems.length === 0) {
    res.status(400).json({ success: false, error: "items or order array is required" });
    return;
  }

  try {
    await Promise.all(
      rawItems.map((entry, idx) =>
        arunDb
          .update(table)
          .set({ sortOrder: entry.sortOrder ?? idx, updatedAt: new Date() })
          .where(eq(table.id, entry.id))
      )
    );
    await logAudit(admin?.userId, `REORDER_${entity.toUpperCase()}`, entity, undefined, { count: rawItems.length }, req.ip);
    triggerClientRevalidation();
    res.json({ success: true, updated: rawItems.length });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
