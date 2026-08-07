export type MacroKey = "protein" | "carbs" | "fat";

type MacroMeta = {
  label: string;
  color: string;
};

// Fixed categorical order — validated against the app's dark card surface
// (#121416) for CVD-safe adjacency, same palette family as activity-meta.ts.
export const MACRO_ORDER: MacroKey[] = ["protein", "carbs", "fat"];

export const MACRO_META: Record<MacroKey, MacroMeta> = {
  protein: { label: "Protein", color: "#d95926" },
  carbs: { label: "Carbs", color: "#3987e5" },
  fat: { label: "Fat", color: "#c98500" },
};
