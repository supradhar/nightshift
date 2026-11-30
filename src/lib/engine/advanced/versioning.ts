import { createJsonDb } from "@/lib/json-db";
import type { Workflow } from "@/lib/engine/types";
import { computeLineDiff, type DiffSummary } from "@/lib/platform/diff";
import { newId } from "@/lib/nightshift/ids";

/**
 * Immutable revision history, diffing, and rollback snapshots for FlowForge workflows.
 */

export interface WorkflowRevision {
  id: string;
  workflowId: string;
  version: number;
  note: string;
  snapshotJson: string;
  createdAt: string;
}

interface VersionStoreShape {
  revisions: WorkflowRevision[];
}

const MAX_REVISIONS_PER_WORKFLOW = 30;
const versionDb = createJsonDb<VersionStoreShape>("flowforge-versions.json", () => ({ revisions: [] }));

export const workflowVersions = {
  async list(workflowId: string): Promise<WorkflowRevision[]> {
    const d = await versionDb.read();
    return d.revisions
      .filter((r) => r.workflowId === workflowId)
      .sort((a, b) => b.version - a.version);
  },

  async commit(workflow: Workflow, note = "Updated workflow"): Promise<WorkflowRevision> {
    return versionDb.update((d) => {
      const existing = d.revisions.filter((r) => r.workflowId === workflow.id);
      const nextVersion = existing.reduce((max, r) => Math.max(max, r.version), 0) + 1;
      const rev: WorkflowRevision = {
        id: newId("rev"),
        workflowId: workflow.id,
        version: nextVersion,
        note: note.trim() || `v${nextVersion}`,
        snapshotJson: JSON.stringify(workflow, null, 2),
        createdAt: new Date().toISOString(),
      };
      d.revisions.unshift(rev);

      // Keep at most MAX_REVISIONS_PER_WORKFLOW revisions per workflow.
      const forWf = d.revisions.filter((r) => r.workflowId === workflow.id);
      if (forWf.length > MAX_REVISIONS_PER_WORKFLOW) {
        const dropIds = new Set(forWf.slice(MAX_REVISIONS_PER_WORKFLOW).map((r) => r.id));
        d.revisions = d.revisions.filter((r) => !dropIds.has(r.id));
      }
      return rev;
    });
  },

  diffRevisions(revA: WorkflowRevision, revB: WorkflowRevision): DiffSummary {
    return computeLineDiff(revA.snapshotJson, revB.snapshotJson);
  },

  parseSnapshot(rev: WorkflowRevision): Workflow {
    return JSON.parse(rev.snapshotJson) as Workflow;
  },
};
