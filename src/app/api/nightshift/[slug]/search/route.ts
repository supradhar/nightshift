import { error, json } from "@/lib/api";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { Bm25Index, type SearchableDocument } from "@/lib/nightshift/knowledge/bm25";
import { chunkDocument, retrieveRelevantChunks } from "@/lib/nightshift/knowledge/chunker";
import { DOCUMENT_LABELS } from "@/lib/nightshift/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) {
    return error("Company not found", 404);
  }

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const [docs, product] = await Promise.all([
    nightshift.listDocuments(company.id),
    ensureProvisioned(company),
  ]);

  const searchable: SearchableDocument[] = [
    ...docs.map((d) => ({
      id: `doc:${d.id}`,
      title: d.title || DOCUMENT_LABELS[d.kind],
      body: d.content,
      kind: `agent:${d.kind}`,
      updatedAt: d.createdAt,
    })),
    ...(company.briefFiles ?? []).map((f) => ({
      id: `brief:${f.id}`,
      title: f.name,
      body: f.text,
      kind: "brief_file",
      updatedAt: f.uploadedAt,
    })),
    ...(product.knowledge ?? []).map((k) => ({
      id: `kb:${k.id}`,
      title: k.title,
      body: k.body,
      kind: "knowledge_article",
      updatedAt: k.createdAt,
    })),
  ];

  if (!query) {
    return json({
      indexedDocuments: searchable.length,
      matches: [],
      chunks: [],
    });
  }

  const index = new Bm25Index(searchable);
  const matches = index.search(query, 10);
  const allChunks = searchable.flatMap((doc) => chunkDocument(doc.id, doc.title, doc.body));
  const chunks = retrieveRelevantChunks(allChunks, query, 6);

  return json({
    query,
    indexedDocuments: searchable.length,
    totalChunks: allChunks.length,
    matches,
    chunks,
  });
}
