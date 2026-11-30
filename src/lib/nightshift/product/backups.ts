import { sha256Hex } from "@/lib/platform/crypto";
import type { CompanyProduct } from "./types";

/**
 * Signed snapshot backup exporter and integrity verifier for `CompanyProduct` state.
 */

export interface ProductBackupSnapshot {
  version: 1;
  slug: string;
  exportedAt: string;
  checksum: string;
  recordCounts: {
    waitlist: number;
    customers: number;
    orders: number;
    tables: number;
    totalTableRows: number;
    screens: number;
  };
  product: CompanyProduct;
}

export function createProductBackupSnapshot(product: CompanyProduct): ProductBackupSnapshot {
  const payloadJson = JSON.stringify(product);
  const checksum = sha256Hex(payloadJson);
  const totalTableRows = Object.values(product.tables ?? {}).reduce((sum, rows) => sum + rows.length, 0);

  return {
    version: 1,
    slug: product.slug,
    exportedAt: new Date().toISOString(),
    checksum,
    recordCounts: {
      waitlist: product.waitlist.length,
      customers: product.customers.length,
      orders: product.orders.length,
      tables: Object.keys(product.tables ?? {}).length,
      totalTableRows,
      screens: product.screens.length,
    },
    product,
  };
}

export function verifyProductBackupSnapshot(snapshot: ProductBackupSnapshot): {
  valid: boolean;
  reason?: string;
} {
  if (snapshot.version !== 1) {
    return { valid: false, reason: `Unsupported backup version ${String(snapshot.version)}` };
  }
  const recomputed = sha256Hex(JSON.stringify(snapshot.product));
  if (recomputed !== snapshot.checksum) {
    return { valid: false, reason: "Backup SHA-256 checksum mismatch" };
  }
  if (snapshot.product.slug !== snapshot.slug) {
    return { valid: false, reason: "Backup slug mismatch" };
  }
  return { valid: true };
}
