export const ACCENTS: Record<string, { label: string; bg: string; text: string; ring: string; soft: string }> = {
  indigo: { label: "Indigo", bg: "bg-indigo-600", text: "text-indigo-600", ring: "ring-indigo-600", soft: "bg-indigo-50" },
  emerald: { label: "Emerald", bg: "bg-emerald-600", text: "text-emerald-600", ring: "ring-emerald-600", soft: "bg-emerald-50" },
  rose: { label: "Rose", bg: "bg-rose-600", text: "text-rose-600", ring: "ring-rose-600", soft: "bg-rose-50" },
  amber: { label: "Amber", bg: "bg-amber-500", text: "text-amber-600", ring: "ring-amber-500", soft: "bg-amber-50" },
  sky: { label: "Sky", bg: "bg-sky-600", text: "text-sky-600", ring: "ring-sky-600", soft: "bg-sky-50" },
  slate: { label: "Slate", bg: "bg-slate-800", text: "text-slate-800", ring: "ring-slate-800", soft: "bg-slate-100" },
};

export function accent(key: string) {
  return ACCENTS[key] ?? ACCENTS.indigo;
}
