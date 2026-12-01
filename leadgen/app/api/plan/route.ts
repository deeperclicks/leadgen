import { NextResponse } from "next/server";
import { authorised } from "@/lib/auth";
import { gridCells } from "@/lib/core";
import { cityViewport, PlacesError } from "@/lib/places";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return NextResponse.json({ error: "GOOGLE_PLACES_API_KEY is not set on the server." }, { status: 500 });
  try {
    const { city, state, grid = 6 } = await req.json();
    const vp = await cityViewport(key, String(city), String(state));
    return NextResponse.json({ cells: gridCells(vp, Math.min(Math.max(Number(grid) || 6, 2), 12)) });
  } catch (e) {
    const err = e as PlacesError;
    return NextResponse.json({ error: err.message }, { status: err.status && err.status < 600 ? err.status : 500 });
  }
}
