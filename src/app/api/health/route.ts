import { NextResponse } from "next/server";
import { getPool } from "@/lib/db/pool";

export async function GET() {
  const dbKind = "local-pglite";
  try {
    await getPool().query("SELECT 1");
    return NextResponse.json({
      ok: true,
      service: "central-business-os",
      database: dbKind,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[health] database check failed:", err);
    return NextResponse.json(
      {
        ok: false,
        service: "central-business-os",
        database: dbKind,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
