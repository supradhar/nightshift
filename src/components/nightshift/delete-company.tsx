"use client";

import { Button } from "@/components/ui/button";
import { deleteCompany } from "@/lib/nightshift/actions";

export function DeleteCompanyButton({ companyId, name }: { companyId: string; name: string }) {
  return (
    <form
      action={deleteCompany}
      onSubmit={(e) => {
        if (!window.confirm(`Delete ${name}? This cannot be undone.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={companyId} />
      <Button type="submit" variant="destructive" size="sm">
        Delete {name}
      </Button>
    </form>
  );
}
