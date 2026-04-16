---
name: database-querying
description: "Patterns for batching and optimizing Drizzle database operations. Core principle: never put a query inside a loop. Use inArray for batch lookups/deletes, multi-row values() for batch inserts, onConflictDoUpdate for upserts, Promise.all for independent queries, and indexes on filtered/sorted columns. Read when a server function operates on multiple rows or queries multiple tables, especially in completion callbacks that process Sidekick Task results."
---

# Database Querying

Database queries have no billing cost, but inefficient patterns cause slow execution, timeouts, and server overload. This skill covers the patterns you must follow when writing queries in server functions, background functions, and completion callbacks.

## Batch Inserts

Never insert rows one at a time in a loop. Drizzle supports multi-row inserts — pass an array of values in a single call.

```ts
// ❌ BAD: N separate INSERT statements
for (const item of items) {
  await db.insert(schema.tasks).values({
    title: item.title,
    status: "pending",
    createdAt: currentTime,
  });
}

// ✅ GOOD: Single INSERT with all rows
if (items.length > 0) {
  await db.insert(schema.tasks).values(
    items.map((item) => ({
      title: item.title,
      status: "pending",
      createdAt: currentTime,
    }))
  );
}
```

This applies any time you're inserting multiple rows into the same table — whether it's 3 rows or 300. Always collect first, then insert once.

## Batch Lookups

Never query for one row per loop iteration. Fetch all rows at once with `inArray`, then index them in a Map for O(1) access.

```ts
// ❌ BAD: N separate SELECT statements
for (const name of names) {
  const rows = await db.select().from(schema.users)
    .where(eq(schema.users.name, name)).limit(1);
  // ...use rows[0]
}

// ✅ GOOD: Single SELECT, then Map lookup
const allUsers = await db.select().from(schema.users)
  .where(inArray(schema.users.name, names));
const usersByName = new Map(allUsers.map((u) => [u.name, u]));

for (const name of names) {
  const user = usersByName.get(name);
  if (!user) continue;
  // ...use user
}
```

This is especially critical in completion callbacks, which often receive data for many entities at once. Look up all entities in one query before entering the processing loop.

## Batch Deletes

When clearing old data before inserting replacements, delete all relevant rows in one statement — not one delete per entity.

```ts
// ❌ BAD: One DELETE per entity
for (const id of entityIds) {
  await db.delete(schema.items)
    .where(eq(schema.items.entityId, id));
}

// ✅ GOOD: Single DELETE for all entities
await db.delete(schema.items)
  .where(inArray(schema.items.entityId, entityIds));
```

## Upserts with onConflictDoUpdate

When a row may or may not already exist, use `onConflictDoUpdate` instead of reading first to decide whether to insert or update. This is atomic and uses one query instead of two.

```ts
// ❌ BAD: Read then conditionally write (2 queries, race-prone)
const existing = await db.select().from(schema.cache)
  .where(eq(schema.cache.key, cacheKey)).limit(1);

if (existing[0]) {
  await db.update(schema.cache)
    .set({ value: newValue, updatedAt: now() })
    .where(eq(schema.cache.key, cacheKey));
} else {
  await db.insert(schema.cache)
    .values({ key: cacheKey, value: newValue, updatedAt: now() });
}

// ✅ GOOD: Single atomic upsert (1 query)
await db.insert(schema.cache)
  .values({ key: cacheKey, value: newValue, updatedAt: now() })
  .onConflictDoUpdate({
    target: schema.cache.key,
    set: { value: newValue, updatedAt: now() },
  });
```

**Prerequisite:** The target column(s) must have a unique index or unique constraint. If they don't, add one to your schema.

## Parallelize Independent Queries

When multiple queries don't depend on each other's results, run them concurrently with `Promise.all`. This is common in server functions that assemble data from several tables.

```ts
// ❌ BAD: Sequential independent queries (total time = sum of all)
const projects = await db.select().from(schema.projects)
  .where(eq(schema.projects.owner, owner));
const settings = await db.select().from(schema.settings)
  .where(eq(schema.settings.owner, owner));
const notifications = await db.select().from(schema.notifications)
  .where(eq(schema.notifications.owner, owner));

// ✅ GOOD: Concurrent queries (total time = max of all)
const [projects, settings, notifications] = await Promise.all([
  db.select().from(schema.projects)
    .where(eq(schema.projects.owner, owner)),
  db.select().from(schema.settings)
    .where(eq(schema.settings.owner, owner)),
  db.select().from(schema.notifications)
    .where(eq(schema.notifications.owner, owner)),
]);
```

Only parallelize queries that are truly independent. If query B needs query A's results (e.g., fetching IDs then fetching related rows), they must stay sequential.

**This is for a small, fixed number of known queries — not for dynamic fanout.** Never use `Promise.all` to map over a list of results and run a query per item. That's just the batch problem from earlier wearing a different hat:

```ts
// ❌ BAD: Parallel fanout — 100 items = 100 concurrent queries overwhelming the DB
const results = await Promise.all(
  items.map((item) => db.select().from(schema.details)
    .where(eq(schema.details.itemId, item.id)))
);

// ✅ GOOD: Single batch query
const allDetails = await db.select().from(schema.details)
  .where(inArray(schema.details.itemId, items.map((i) => i.id)));
```

`Promise.all` is for 2–5 independent queries you can see and count in your code, not for data-driven loops.

## Scope Your Queries

Only fetch the rows you actually need. Don't fetch an entire table or all of a user's data just to check a handful of IDs.

```ts
// ❌ BAD: Fetch ALL followed items to check 5 IDs
const allFollows = await db.select().from(schema.follows)
  .where(eq(schema.follows.owner, owner));
const followedIds = new Set(allFollows.map((f) => f.itemId));
// then check: followedIds.has(someId)

// ✅ GOOD: Only check the specific IDs you care about
const relevantIds = displayedItems.map((item) => item.id);
const follows = await db.select().from(schema.follows)
  .where(and(
    eq(schema.follows.owner, owner),
    inArray(schema.follows.itemId, relevantIds)
  ));
const followedIds = new Set(follows.map((f) => f.itemId));
```

This matters most when the full dataset could be large (hundreds of follows, thousands of items) but you only need to check a small subset.

## Putting It Together

These anti-patterns compound when a function processes bulk data — most commonly in completion callbacks, but also in import functions, sync jobs, or any server function that handles multiple entities with child records. A function that receives updates for 10 entities with 20 child items each can easily produce 200+ individual queries if written naively.

The correct structure is:

```ts
execute: async (sdk: ServerSdk, { updates }) => {
  const db = sdk.db<typeof schema>();
  const currentTime = now();

  // 1. Batch-lookup all parent entities in one query
  const names = updates.map((u) => u.name);
  const entities = await db.select().from(schema.entities)
    .where(inArray(schema.entities.name, names));
  const entityMap = new Map(entities.map((e) => [e.name, e]));

  // 2. Batch-delete old child records for all entities at once
  const entityIds = entities.map((e) => e.id);
  await db.delete(schema.childRecords)
    .where(inArray(schema.childRecords.entityId, entityIds));

  // 3. Collect all new child records across all entities
  const allChildren: (typeof schema.childRecords.$inferInsert)[] = [];
  const entityUpdates: { id: number; fields: Record<string, unknown> }[] = [];

  for (const update of updates) {
    const entity = entityMap.get(update.name);
    if (!entity) continue;

    entityUpdates.push({ id: entity.id, fields: { updatedAt: currentTime } });

    for (const child of update.children) {
      allChildren.push({
        entityId: entity.id,
        title: child.title,
        createdAt: currentTime,
      });
    }
  }

  // 4. Batch-insert all child records in one query
  if (allChildren.length > 0) {
    await db.insert(schema.childRecords).values(allChildren);
  }

  // 5. Update parent entities (these must be individual since each
  //    may have different field values — but the lookups are already done)
  for (const { id, fields } of entityUpdates) {
    await db.update(schema.entities).set(fields)
      .where(eq(schema.entities.id, id));
  }
}
```

This pattern reduces what could be hundreds of queries down to a handful: one batch lookup, one batch delete, one batch insert, and one update per parent entity.

## Indexes

SQLite only indexes primary keys by default. Any column you filter or join on regularly should have an index — without one, every query on that column is a full table scan.

**Rule of thumb:** If a column appears in a `where`, `orderBy`, or `innerJoin` clause across multiple server functions, it needs an index.

Common columns that need indexes:

- **Foreign keys** (e.g., `artistId`, `projectId`, `parentId`) — these are the most frequently missed. Unlike some databases, SQLite does not auto-index foreign key columns.
- **Owner/user columns** — almost every query filters by `owner`; without an index every query scans all users' data.
- **Lookup columns** — any column used for `eq()` or `inArray()` searches (e.g., `name`, `email`, `slug`).
- **Sort columns** — columns in `orderBy` benefit from indexes, especially combined with a filter (e.g., items for a specific user sorted by `createdAt`).

```ts
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  owner: text("owner").notNull(),
  projectId: integer("project_id").notNull(),
  status: text("status").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("items_owner_idx").on(table.owner),
  index("items_project_id_idx").on(table.projectId),
]);
```

**Composite indexes** cover queries that filter on multiple columns together. A composite index on `(owner, status)` speeds up `where(and(eq(owner, x), eq(status, y)))` and also covers queries that filter on `owner` alone (the leftmost column). Order the columns from most selective (or most commonly filtered alone) to least.

```ts
// Composite index for queries that filter by owner + status together
index("items_owner_status_idx").on(table.owner, table.status),
```

**When not to index:** Don't index columns you only read from query results but never filter on (e.g., `bio`, `description`, `imageUrl`). Indexes on low-cardinality boolean columns are rarely helpful unless combined with other columns in a composite index.

**Review your queries after writing them.** Before finalizing a schema, scan every `where`, `orderBy`, and join in your server functions and confirm each filtered column has a matching index.

## Quick Reference

| Pattern | Instead of | Use |
|---------|-----------|-----|
| Insert N rows | `for` loop with individual `insert` | Single `insert().values([...])` |
| Look up N entities | `for` loop with individual `select` | Single `select` with `inArray`, then Map |
| Delete for N entities | `for` loop with individual `delete` | Single `delete` with `inArray` |
| Insert or update | `select` then `if/else` insert/update | `insert().onConflictDoUpdate()` |
| N independent queries | Sequential `await` | `Promise.all([...])` |
| Check subset membership | Fetch all, filter in JS | Query with `inArray` on the subset |
| Columns in `where`/`orderBy`/joins | No index (full table scan) | Add `index()` in schema table definition |
