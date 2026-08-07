import { NextRequest, NextResponse } from "next/server";
import { withDatabaseClient } from "@/lib/db";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as
    | { pairKey?: string; decision?: string }
    | null;

  const pairKey = body?.pairKey;
  const decision = body?.decision;

  if (!pairKey || (decision !== "duplicate" && decision !== "distinct")) {
    return NextResponse.json(
      { error: "Expected { pairKey: string, decision: 'duplicate' | 'distinct' }" },
      { status: 400 }
    );
  }

  await withDatabaseClient((client) =>
    client.query(
      `insert into workout_duplicate_decisions (pair_key, decision)
       values ($1, $2)
       on conflict (pair_key) do update set decision = excluded.decision, decided_at = now()`,
      [pairKey, decision]
    )
  );

  return NextResponse.json({ ok: true });
}
