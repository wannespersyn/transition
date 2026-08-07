import type { FunctionDeclaration } from "@google/genai";
import { getCorrelation, getLatestValue, getMetricTrend, getWorkouts, KNOWN_METRICS } from "@/lib/ai-tools";

const DATE_PARAM = {
  type: "string" as const,
  description: "Date in YYYY-MM-DD format.",
};

// Function declarations Gemini sees. Descriptions spell out the exact metric
// names so the model queries what actually exists instead of guessing (e.g.
// it must not invent "vo2max" or "training_load" — those aren't tracked).
// parametersJsonSchema takes plain JSON Schema (lowercase types) — see
// FunctionDeclaration in @google/genai's type declarations.
export const ASSISTANT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "get_metric_trend",
    description:
      `Get the daily values of one health/fitness metric between two dates. ` +
      `Valid metric names: ${KNOWN_METRICS.join(", ")}. Use this for "how has X evolved" ` +
      `or "show me X over the last N weeks" style questions.`,
    parametersJsonSchema: {
      type: "object",
      properties: {
        metric: { type: "string", enum: [...KNOWN_METRICS], description: "Metric name — must be one of the valid metric names." },
        from: DATE_PARAM,
        to: DATE_PARAM,
      },
      required: ["metric", "from", "to"],
    },
  },
  {
    name: "get_latest_value",
    description:
      `Get the most recently recorded value of a single metric, with the date it was logged. ` +
      `Valid metric names: ${KNOWN_METRICS.join(", ")}. Use this for "what's my current X" questions.`,
    parametersJsonSchema: {
      type: "object",
      properties: {
        metric: { type: "string", enum: [...KNOWN_METRICS], description: "Metric name — must be one of the valid metric names." },
      },
      required: ["metric"],
    },
  },
  {
    name: "get_workouts",
    description:
      "Get logged workouts (activity type, start date, duration, distance, energy burned, source app) " +
      "between two dates. Use this for training-volume, discipline-mix, or specific-session questions.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        from: DATE_PARAM,
        to: DATE_PARAM,
      },
      required: ["from", "to"],
    },
  },
  {
    name: "get_correlation",
    description:
      "Compute the Pearson correlation between two metrics over a date range, using only the days " +
      "where both metrics were logged. Returns the correlation coefficient, the number of paired days, " +
      "and the paired data points. Use this for 'how does X relate to Y' style questions — never eyeball " +
      "a relationship from two separate trend calls.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        metricA: { type: "string", enum: [...KNOWN_METRICS], description: "First metric name." },
        metricB: { type: "string", enum: [...KNOWN_METRICS], description: "Second metric name." },
        from: DATE_PARAM,
        to: DATE_PARAM,
      },
      required: ["metricA", "metricB", "from", "to"],
    },
  },
];

/** Runs a tool call by name and returns its result as a plain JSON-serializable value. */
export async function runAssistantTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case "get_metric_trend": {
      const { metric, from, to } = args as { metric: string; from: string; to: string };
      return getMetricTrend(metric, from, to);
    }
    case "get_latest_value": {
      const { metric } = args as { metric: string };
      return getLatestValue(metric);
    }
    case "get_workouts": {
      const { from, to } = args as { from: string; to: string };
      return getWorkouts(from, to);
    }
    case "get_correlation": {
      const { metricA, metricB, from, to } = args as { metricA: string; metricB: string; from: string; to: string };
      return getCorrelation(metricA, metricB, from, to);
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
