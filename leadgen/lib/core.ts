export type Lead = {
  id: string;
  name: string;
  phone: string;
  rating: number;
  reviews: number;
  address: string;
  maps: string;
};

export type Rect = { low: { latitude: number; longitude: number }; high: { latitude: number; longitude: number } };

export type Filters = { minRating: number; minReviews: number; mobileOnly: boolean };

/** Format an Indian number as +91 XXXXX XXXXX. Other numbers are returned tidied. */
export function formatPhone(raw: string | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/[^\d+]/g, "");
  const d = digits.replace(/^\+/, "");
  let n = d;
  if (n.startsWith("91") && n.length === 12) n = n.slice(2);
  else if (n.startsWith("0") && n.length === 11) n = n.slice(1);
  if (n.length === 10) return `+91 ${n.slice(0, 5)} ${n.slice(5)}`;
  return raw.trim();
}

export function isIndianMobile(phone: string): boolean {
  const m = phone.replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(m);
}

type RawPlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  rating?: number;
  userRatingCount?: number;
  websiteUri?: string;
  googleMapsUri?: string;
  businessStatus?: string;
};

/** Returns a Lead when the place passes every rule, otherwise null. */
export function toLead(p: RawPlace, f: Filters): Lead | null {
  if (!p.id || !p.displayName?.text) return null;
  if (p.websiteUri) return null;
  if (p.businessStatus && p.businessStatus !== "OPERATIONAL") return null;
  const phone = formatPhone(p.internationalPhoneNumber || p.nationalPhoneNumber);
  if (!phone) return null;
  if (f.mobileOnly && !isIndianMobile(phone)) return null;
  if ((p.rating ?? 0) < f.minRating) return null;
  if ((p.userRatingCount ?? 0) < f.minReviews) return null;
  return {
    id: p.id,
    name: p.displayName.text,
    phone,
    rating: p.rating ?? 0,
    reviews: p.userRatingCount ?? 0,
    address: p.formattedAddress ?? "",
    maps: p.googleMapsUri ?? "",
  };
}

/** Split a rectangle into n x n cells. */
export function gridCells(vp: Rect, n: number): Rect[] {
  const cells: Rect[] = [];
  const dLat = (vp.high.latitude - vp.low.latitude) / n;
  const dLng = (vp.high.longitude - vp.low.longitude) / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      cells.push({
        low: { latitude: vp.low.latitude + i * dLat, longitude: vp.low.longitude + j * dLng },
        high: { latitude: vp.low.latitude + (i + 1) * dLat, longitude: vp.low.longitude + (j + 1) * dLng },
      });
  // Search from the middle of the city outwards: busiest areas first.
  const mid = (r: Rect) => [(r.low.latitude + r.high.latitude) / 2, (r.low.longitude + r.high.longitude) / 2];
  const cLat = (vp.low.latitude + vp.high.latitude) / 2;
  const cLng = (vp.low.longitude + vp.high.longitude) / 2;
  return cells.sort((a, b) => {
    const [a1, a2] = mid(a);
    const [b1, b2] = mid(b);
    return Math.hypot(a1 - cLat, a2 - cLng) - Math.hypot(b1 - cLat, b2 - cLng);
  });
}

const ORD = (d: number) => {
  if (d % 100 >= 11 && d % 100 <= 13) return "th";
  return ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[d % 10] ?? "th";
};

/** "2nd December 2026 Leads" for tomorrow in India time. */
export function tomorrowSubject(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  const t = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1));
  const month = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long" }).format(t);
  const d = t.getUTCDate();
  return `${d}${ORD(d)} ${month} ${t.getUTCFullYear()} Leads`;
}

export function csvEscape(v: string | number): string {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(leads: Lead[]): string {
  const head = ["No", "Business name", "Phone", "Rating", "Reviews", "Address", "Google Maps link"];
  const rows = leads.map((l, i) => [i + 1, l.name, l.phone, l.rating, l.reviews, l.address, l.maps].map(csvEscape).join(","));
  return "﻿" + [head.join(","), ...rows].join("\r\n");
}

/** Give each recipient their own, non-overlapping slice of up to perPerson leads. */
export function splitLeads(leads: Lead[], people: number, perPerson: number): Lead[][] {
  const out: Lead[][] = [];
  for (let i = 0; i < people; i++) out.push(leads.slice(i * perPerson, (i + 1) * perPerson));
  return out;
}
