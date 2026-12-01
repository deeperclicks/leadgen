import { Filters, Lead, Rect, toLead } from "./core";

const URL_ = "https://places.googleapis.com/v1/places:searchText";

export class PlacesError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
  }
}

async function call(key: string, body: object, mask: string) {
  const res = await fetch(URL_, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message ?? `Google returned ${res.status}`;
    throw new PlacesError(msg, res.status);
  }
  return json;
}

/** The map box of a city (one cheap request). */
export async function cityViewport(key: string, city: string, state: string): Promise<Rect> {
  const json = await call(key, { textQuery: `${city}, ${state}, India`, pageSize: 1, regionCode: "IN" }, "places.viewport,places.displayName");
  const vp = json?.places?.[0]?.viewport;
  if (!vp) throw new PlacesError(`Couldn't find "${city}, ${state}" on Google Maps. Check the spelling.`, 404);
  return vp as Rect;
}

const MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.rating",
  "places.userRatingCount",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.businessStatus",
  "nextPageToken",
].join(",");

/** Search one map cell (up to 3 pages = 60 places) and keep only the qualifying leads. */
export async function searchCell(key: string, type: string, cell: Rect, f: Filters) {
  const leads: Lead[] = [];
  let requests = 0;
  let seen = 0;
  let pageToken: string | undefined;
  for (let page = 0; page < 3; page++) {
    const json = await call(key, { textQuery: type, locationRestriction: { rectangle: cell }, pageSize: 20, regionCode: "IN", ...(pageToken ? { pageToken } : {}) }, MASK);
    requests++;
    for (const p of json.places ?? []) {
      seen++;
      const l = toLead(p, f);
      if (l) leads.push(l);
    }
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return { leads, requests, seen };
}
