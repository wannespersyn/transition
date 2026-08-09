import { GoogleGenAI, type Content, type FunctionCall, type Part } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { ASSISTANT_FUNCTION_DECLARATIONS, runAssistantTool } from "@/lib/assistant-tools";
import { ASSISTANT_SYSTEM_PROMPT, todayContextLine } from "@/lib/assistant-prompt";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = "gemini-flash-latest";
const MAX_TOOL_ITERATIONS = 5;

type ChatMessage = { role: "user" | "assistant"; content: string };

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (cachedClient) return cachedClient;
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY env var.");
  }
  cachedClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return cachedClient;
}

function isValidHistory(value: unknown): value is ChatMessage[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (m) =>
        typeof m === "object" &&
        m !== null &&
        ((m as ChatMessage).role === "user" || (m as ChatMessage).role === "assistant") &&
        typeof (m as ChatMessage).content === "string" &&
        (m as ChatMessage).content.trim().length > 0
    )
  );
}

async function runFunctionCalls(calls: FunctionCall[]): Promise<Part[]> {
  return Promise.all(
    calls.map(async (call) => {
      if (!call.name) {
        return { functionResponse: { response: { error: "Function call had no name." } } };
      }
      try {
        const output = await runAssistantTool(call.name, call.args ?? {});
        return { functionResponse: { id: call.id, name: call.name, response: { output } } };
      } catch (err) {
        return {
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { error: err instanceof Error ? err.message : String(err) },
          },
        };
      }
    })
  );
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { messages?: unknown } | null;

  if (!isValidHistory(body?.messages)) {
    return NextResponse.json(
      { error: "Expected { messages: { role: 'user' | 'assistant', content: string }[] }" },
      { status: 400 }
    );
  }

  const client = getClient();
  const contents: Content[] = body!.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const systemInstruction = `${ASSISTANT_SYSTEM_PROMPT}\n\n${todayContextLine()}`;

  let reply = "";

  try {
    for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration++) {
      const response = await client.models.generateContent({
        model: MODEL,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: ASSISTANT_FUNCTION_DECLARATIONS }],
        },
      });

      const calls = response.functionCalls;
      if (!calls || calls.length === 0) {
        reply = response.text?.trim() ?? "";
        break;
      }

      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) contents.push(modelContent);

      contents.push({ role: "user", parts: await runFunctionCalls(calls) });

      // Last allowed iteration still asked for another tool call — fall
      // through with whatever text (if any) came back instead of looping
      // forever.
      if (iteration === MAX_TOOL_ITERATIONS - 1) {
        reply =
          response.text?.trim() ||
          "Ik had meer stappen nodig om dit te beantwoorden — probeer de vraag specifieker te stellen.";
      }
    }
  } catch (error) {
    console.error("Assistant chat failed", error);
    return NextResponse.json({ error: "Failed to get a response from the assistant." }, { status: 500 });
  }

  return NextResponse.json({ reply });
}
