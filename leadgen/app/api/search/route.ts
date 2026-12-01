import { NextResponse } from "next/server";
import { authorised } from "@/lib/auth";
import { searchCell, PlacesError } from "@/lib/places";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return NextResponse.json({ error: "GOOGLE_PLACES_API_KEY is not set on the server." }, { status: 500 });
  try {
    const { type, cell, minRating = 3.5, minReviews = 50, mobileOnly = false } = await req.json();
    const r = await searchCell(key, String(type), cell, { minRating: Number(minRating), minReviews: Number(minReviews), mobileOnly: !!mobileOnly });
    return NextResponse.json(r);
  } catch (e) {
    const err = e as PlacesError;
    return NextResponse.json({ error: err.message }, { status: err.status && err.status < 600 ? err.status : 500 });
  }
}
