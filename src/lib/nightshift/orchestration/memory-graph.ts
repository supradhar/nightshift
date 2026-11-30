import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { textSimilarity } from "@/lib/nightshift/knowledge/bm25";
import type { AgentKey } from "@/lib/nightshift/types";

/**
 * Cross-cycle episodic memory graph storing verified facts, decisions,
 * customer objections, and research citations with temporal decay scoring.
 */

export type MemoryKind = "fact" | "decision" | "objection" | "citation" | "metric";

export interface MemoryNode {
  id: string;
  kind: MemoryKind;
  agent: AgentKey;
  statement: string;
  confidence: number;
  tags: string[];
  supersededBy?: string;
  createdAt: string;
}

function filePath(slug: string): string {
  return path.join(dataDir(), "apps", slug, "agent-memory.json");
}

async function readNodes(slug: string): Promise<MemoryNode[]> {
  try {
    const raw = await fs.readFile(filePath(slug), "utf8");
    const parsed = JSON.parse(raw) as { nodes?: MemoryNode[] };
    return parsed.nodes ?? [];
  } catch {
    return [];
  }
}

async function writeNodes(slug: string, nodes: MemoryNode[]): Promise<void> {
  const file = filePath(slug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ nodes }, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Score memory relevance combining semantic similarity, confidence, and exponential age decay. */
export function scoreMemoryRelevance(
  node: MemoryNode,
  query: string,
  nowMs = Date.now(),
  halfLifeDays = 30,
): number {
  if (node.supersededBy) return 0;
  const sim = textSimilarity(`${node.statement} ${node.tags.join(" ")}`, query);
  const ageDays = Math.max(0, (nowMs - Date.parse(node.createdAt)) / 86_400_000);
  const decay = Math.pow(0.5, ageDays / halfLifeDays);
  return Number(((sim * 0.7 + node.confidence * 0.3) * decay).toFixed(4));
}

export const memoryGraph = {
  async remember(
    slug: string,
    input: { kind: MemoryKind; agent: AgentKey; statement: string; confidence?: number; tags?: string[] },
  ): Promise<MemoryNode> {
    const nodes = await readNodes(slug);
    const statement = input.statement.trim();
    const newNode: MemoryNode = {
      id: newId("mem"),
      kind: input.kind,
      agent: input.agent,
      statement,
      confidence: Math.max(0.1, Math.min(1, input.confidence ?? 0.8)),
      tags: input.tags ?? [],
      createdAt: new Date().toISOString(),
    };

    // Supersede near-duplicate active memories of the same kind.
    for (const existing of nodes) {
      if (!existing.supersededBy && existing.kind === newNode.kind) {
        if (textSimilarity(existing.statement, statement) >= 0.75) {
          existing.supersededBy = newNode.id;
        }
      }
    }

    nodes.unshift(newNode);
    if (nodes.length > 500) nodes.length = 500;
    await writeNodes(slug, nodes);
    return newNode;
  },

  async recall(slug: string, query: string, limit = 8): Promise<Array<MemoryNode & { relevance: number }>> {
    const nodes = await readNodes(slug);
    return nodes
      .map((n) => ({ ...n, relevance: scoreMemoryRelevance(n, query) }))
      .filter((n) => n.relevance > 0.05)
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, limit);
  },

  async listActive(slug: string, kind?: MemoryKind): Promise<MemoryNode[]> {
    const nodes = await readNodes(slug);
    return nodes.filter((n) => !n.supersededBy && (!kind || n.kind === kind));
  },
};
