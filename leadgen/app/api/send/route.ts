import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { authorised } from "@/lib/auth";
import { Lead, splitLeads, toCsv, tomorrowSubject } from "@/lib/core";

export const maxDuration = 60;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  if (!authorised(req)) return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return NextResponse.json({ error: "GMAIL_USER / GMAIL_APP_PASSWORD are not set on the server." }, { status: 500 });

  const { leads, emails, perPerson, label } = (await req.json()) as { leads: Lead[]; emails: string[]; perPerson: number; label?: string };
  const to = (emails ?? []).map((e) => e.trim()).filter(Boolean);
  if (!to.length || to.some((e) => !EMAIL.test(e))) return NextResponse.json({ error: "Check the email addresses." }, { status: 400 });
  if (!Array.isArray(leads) || !leads.length) return NextResponse.json({ error: "No leads to send." }, { status: 400 });

  const subject = tomorrowSubject();
  const slices = splitLeads(leads, to.length, Math.max(1, Number(perPerson) || 200));
  const tx = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  const sent: { email: string; count: number }[] = [];
  const failed: { email: string; error: string }[] = [];

  for (let i = 0; i < to.length; i++) {
    const chunk = slices[i];
    if (!chunk.length) continue;
    try {
      await tx.sendMail({
        from: `Hanish Lead Generation <${user}>`,
        to: to[i],
        subject,
        text: `Hi,\n\nYour ${chunk.length} leads for calling are attached (${label ?? "businesses without a website"}).\nEvery business has a phone number, a 3.5+ style rating and plenty of reviews, and none of them has a website on Google Maps.\n\nAll the best with the calls!`,
        attachments: [{ filename: `${subject.replace(/\s+/g, "-")}-${i + 1}.csv`, content: toCsv(chunk), contentType: "text/csv; charset=utf-8" }],
      });
      sent.push({ email: to[i], count: chunk.length });
    } catch (e) {
      failed.push({ email: to[i], error: e instanceof Error ? e.message : "Failed" });
    }
  }
  return NextResponse.json({ subject, sent, failed, unused: Math.max(0, leads.length - to.length * (Number(perPerson) || 200)) });
}
