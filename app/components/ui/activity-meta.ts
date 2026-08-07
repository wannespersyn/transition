export type ActivityKey = "cycling" | "strength" | "swim" | "running" | "other";

type ActivityMeta = {
  label: string;
  color: string;
};

// Fixed categorical order — validated against the app's dark card surface
// (#121416) for CVD-safe adjacency in both the stacked bar chart and the
// donut ring. Never reorder or recolor based on which activities are
// present; unrecognized activity types fall into "other".
export const ACTIVITY_ORDER: ActivityKey[] = ["cycling", "strength", "swim", "running"];

export const ACTIVITY_META: Record<ActivityKey, ActivityMeta> = {
  cycling: { label: "Cycling", color: "#d95926" },
  strength: { label: "Strength", color: "#199e70" },
  swim: { label: "Swim", color: "#c98500" },
  running: { label: "Running", color: "#3987e5" },
  other: { label: "Other", color: "#7C8B85" },
};

export function classifyActivity(activityType: string): ActivityKey {
  switch (activityType) {
    case "Cycling":
      return "cycling";
    case "Running":
      return "running";
    case "Swim":
      return "swim";
    case "Traditional Strength Training":
      return "strength";
    default:
      return "other";
  }
}
