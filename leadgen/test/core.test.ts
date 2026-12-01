import assert from "node:assert/strict";
import { formatPhone, isIndianMobile, toLead, gridCells, tomorrowSubject, splitLeads, toCsv } from "../lib/core.ts";

assert.equal(formatPhone("099123 45678"), "+91 99123 45678");
assert.equal(formatPhone("+91 99123 45678"), "+91 99123 45678");
assert.equal(isIndianMobile("+91 99123 45678"), true);
assert.equal(isIndianMobile("+91 40 2345 6789"), false);

const f = { minRating: 3.5, minReviews: 50, mobileOnly: false };
const good = { id: "a", displayName: { text: "Good" }, nationalPhoneNumber: "099123 45678", rating: 4.2, userRatingCount: 80, businessStatus: "OPERATIONAL" };
assert.ok(toLead(good, f));
assert.equal(toLead({ ...good, websiteUri: "http://x.com" }, f), null);
assert.equal(toLead({ ...good, rating: 3.4 }, f), null);
assert.equal(toLead({ ...good, userRatingCount: 49 }, f), null);
assert.equal(toLead({ ...good, nationalPhoneNumber: undefined }, f), null);
assert.equal(toLead({ ...good, businessStatus: "CLOSED_PERMANENTLY" }, f), null);

const cells = gridCells({ low: { latitude: 0, longitude: 0 }, high: { latitude: 6, longitude: 6 } }, 6);
assert.equal(cells.length, 36);

assert.equal(tomorrowSubject(new Date("2026-12-01T19:44:00Z")), "3rd December 2026 Leads"); // 1 Dec 2026 IST 01:14 on 2 Dec -> tomorrow 3rd
assert.equal(tomorrowSubject(new Date("2026-11-30T10:00:00Z")), "1st December 2026 Leads");
assert.equal(tomorrowSubject(new Date("2026-12-31T10:00:00Z")), "1st January 2027 Leads");
assert.equal(tomorrowSubject(new Date("2026-12-10T10:00:00Z")), "11th December 2026 Leads");

const many = Array.from({ length: 900 }, (_, i) => ({ id: String(i), name: "n" + i, phone: "p", rating: 4, reviews: 60, address: "a, b", maps: "m" }));
const s = splitLeads(many, 4, 200);
assert.deepEqual(s.map((x) => x.length), [200, 200, 200, 200]);
assert.equal(new Set(s.flat().map((l) => l.id)).size, 800);
assert.ok(toCsv(many.slice(0, 1)).includes('"a, b"'));
console.log("all core tests passed");
