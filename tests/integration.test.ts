import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

let tempDir = "";
const prevDataDir = process.env.FLOWFORGE_DATA_DIR;

before(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "nightshift-int-test-"));
  process.env.FLOWFORGE_DATA_DIR = tempDir;
});

after(async () => {
  if (prevDataDir === undefined) delete process.env.FLOWFORGE_DATA_DIR;
  else process.env.FLOWFORGE_DATA_DIR = prevDataDir;
  if (tempDir) {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
});

describe("integration/persistent stores", () => {
  it("persists and verifies hash-chained audit logs and CSV exports", async () => {
    const { auditTrail } = await import("@/lib/nightshift/runtime/audit");
    await auditTrail.append("int-co", {
      actor: "founder@example.com",
      action: "company.provision",
      target: "int-co",
      meta: { plan: "pro" },
    });
    await auditTrail.append("int-co", {
      actor: "founder@example.com",
      action: "crm.deal_create",
      target: "deal_1",
    });

    const verify = await auditTrail.verify("int-co");
    assert.equal(verify.valid, true);
    assert.equal(verify.totalEntries, 2);

    const csv = await auditTrail.exportCsv("int-co");
    assert.ok(csv.includes("company.provision"));
    assert.ok(csv.includes("crm.deal_create"));
  });

  it("issues, verifies, enforces scopes, and revokes company API keys", async () => {
    const { companyApiKeys } = await import("@/lib/nightshift/runtime/api-keys");
    const issued = await companyApiKeys.issue("int-co", {
      name: "CI Runner",
      scopes: ["read", "webhooks"],
      expiresInDays: 30,
    });
    assert.ok(issued.plaintextKey.startsWith("ns_live_"));

    const okRead = await companyApiKeys.verify("int-co", issued.plaintextKey, "read");
    assert.equal(okRead.valid, true);

    const deniedBilling = await companyApiKeys.verify("int-co", issued.plaintextKey, "billing");
    assert.equal(deniedBilling.valid, false);

    const revoked = await companyApiKeys.revoke("int-co", issued.record.id);
    assert.equal(revoked, true);

    const afterRevoke = await companyApiKeys.verify("int-co", issued.plaintextKey, "read");
    assert.equal(afterRevoke.valid, false);
  });

  it("manages encrypted secrets vault, workflow revisions, and notifications", async () => {
    const { secretsVault } = await import("@/lib/engine/advanced/secrets-vault");
    const { workflowVersions } = await import("@/lib/engine/advanced/versioning");
    const { notificationCenter } = await import("@/lib/platform/notifications");

    const masked = await secretsVault.setSecret("TEST_API_TOKEN", "tok_live_secret999", "Test token");
    assert.equal(masked.name, "TEST_API_TOKEN");
    assert.equal(masked.maskedPreview.includes("secret999"), false);

    const resolved = await secretsVault.resolveMap();
    assert.equal(resolved.TEST_API_TOKEN, "tok_live_secret999");

    const wfBase = {
      id: "wf_int_1",
      name: "V1",
      description: "",
      enabled: true,
      trigger: { type: "manual" as const },
      steps: [{ type: "log" as const, message: "hello" }],
      vars: {},
      createdAt: "2026-11-01T00:00:00Z",
      updatedAt: "2026-11-01T00:00:00Z",
      runCount: 0,
    };
    const r1 = await workflowVersions.commit(wfBase, "Initial");
    const r2 = await workflowVersions.commit({ ...wfBase, name: "V2" }, "Rename");
    const diff = workflowVersions.diffRevisions(r1, r2);
    assert.ok(diff.added >= 1 && diff.removed >= 1);

    await notificationCenter.push({
      userId: "admin",
      category: "security",
      priority: "high",
      title: "Secret added",
      body: "TEST_API_TOKEN stored",
    });
    const list = await notificationCenter.list("admin");
    assert.equal(list.unreadCount >= 1, true);
    await notificationCenter.markRead("admin");
    const afterRead = await notificationCenter.list("admin");
    assert.equal(afterRead.unreadCount, 0);
  });

  it("creates intake forms, validates submissions, and builds DB sync batches", async () => {
    const { companyForms } = await import("@/lib/nightshift/runtime/forms");
    const { buildSyncBatch } = await import("@/lib/db/sync");

    const form = await companyForms.ensureDefaultForm("int-co", "Integration Co");
    const okSub = await companyForms.submit("int-co", form.id, {
      full_name: "Taylor",
      email: "taylor@example.com",
      team_size: "6-25",
      goal: "Automate onboarding",
    });
    assert.equal(okSub.ok, true);

    const spamSub = await companyForms.submit(
      "int-co",
      form.id,
      { full_name: "Bot", email: "bot@example.com", team_size: "1-5" },
      "bot-filled-honeypot",
    );
    assert.equal(spamSub.ok, false);

    const batch = await buildSyncBatch();
    assert.ok("users" in batch.counts);
    assert.ok("companies" in batch.counts);
  });
});
