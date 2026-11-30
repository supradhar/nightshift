import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildDelete, buildInsert, buildUpdate, quoteIdent, selectFrom } from "@/lib/db/sql-builder";
import { MIGRATIONS, planMigrations, renderFullSchemaSql } from "@/lib/db/migrations";
import { parseDatabaseUrl } from "@/lib/db/driver";

describe("db/sql-builder", () => {
  it("builds parameterized SELECT, INSERT UPSERT, UPDATE, and DELETE queries", () => {
    const q = selectFrom("companies", ["id", "slug", "name"])
      .eq("user_id", "u_1")
      .whereIn("status", ["building", "live"])
      .orderBy("created_at", "DESC")
      .limit(10)
      .build();

    assert.equal(
      q.text,
      'SELECT "id", "slug", "name" FROM "companies" WHERE "user_id" = $1 AND "status" IN ($2, $3) ORDER BY "created_at" DESC LIMIT 10',
    );
    assert.deepEqual(q.params, ["u_1", "building", "live"]);

    const ins = buildInsert(
      "users",
      { id: "u_1", email: "a@b.com" },
      { conflictTarget: ["id"], updateOnConflict: true, returning: ["id"] },
    );
    assert.ok(ins.text.includes('ON CONFLICT ("id") DO UPDATE SET "email" = EXCLUDED."email"'));
    assert.ok(ins.text.endsWith('RETURNING "id"'));

    const upd = buildUpdate("users", { plan: "pro" }, { id: "u_1" });
    assert.equal(upd.text, 'UPDATE "users" SET "plan" = $1 WHERE "id" = $2');

    const del = buildDelete("sessions", { token: "tok" });
    assert.equal(del.text, 'DELETE FROM "sessions" WHERE "token" = $1');
  });

  it("rejects unsafe SQL identifiers and unguarded updates/deletes", () => {
    assert.throws(() => quoteIdent("users; DROP TABLE users;--"));
    assert.throws(() => buildUpdate("users", { plan: "pro" }, {}));
    assert.throws(() => buildDelete("users", {}));
  });
});

describe("db/migrations & driver", () => {
  it("plans pending migrations and detects checksum drift", () => {
    const planFresh = planMigrations([]);
    assert.equal(planFresh.currentVersion, 0);
    assert.equal(planFresh.pending.length, MIGRATIONS.length);

    const first = MIGRATIONS[0]!;
    const planDrift = planMigrations([
      {
        id: first.id,
        version: first.version,
        name: first.name,
        checksum: "tampered_checksum",
        appliedAt: "2026-01-01T00:00:00Z",
        durationMs: 12,
      },
    ]);
    assert.equal(planDrift.driftWarnings.length, 1);
    assert.equal(planDrift.pending.length, MIGRATIONS.length - 1);

    const fullSql = renderFullSchemaSql();
    assert.ok(fullSql.includes("CREATE TABLE IF NOT EXISTS companies"));
    assert.ok(fullSql.includes("CREATE TABLE IF NOT EXISTS audit_log"));
  });

  it("parses Neon PostgreSQL connection strings and masks passwords", () => {
    const parsed = parseDatabaseUrl(
      "postgresql://neondb_owner:supersecretpassword@ep-twilight-sound.us-east-2.aws.neon.tech/neondb?sslmode=require",
    );
    assert.ok(parsed);
    assert.equal(parsed.isNeon, true);
    assert.equal(parsed.httpEndpoint, "https://ep-twilight-sound.us-east-2.aws.neon.tech/sql");
    assert.equal(parsed.rawMasked.includes("supersecretpassword"), false);
  });
});
