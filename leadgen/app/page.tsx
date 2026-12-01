"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lead, Rect } from "@/lib/core";

const csvOf = (leads: Lead[]) =>
  "﻿" +
  ["No,Business name,Phone,Rating,Reviews,Address,Google Maps link", ...leads.map((l, i) => [i + 1, l.name, l.phone, l.rating, l.reviews, l.address, l.maps].map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(","))].join("\r\n");

function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(pointer:fine)").matches) return;
    document.body.classList.add("has-cursor");
    let x = 0, y = 0, rx = 0, ry = 0, raf = 0;
    const move = (e: MouseEvent) => {
      x = e.clientX; y = e.clientY;
      if (dot.current) dot.current.style.transform = `translate(${x}px,${y}px)`;
      const t = e.target as HTMLElement;
      ring.current?.classList.toggle("big", !!t.closest("button,a,input,textarea,label,.hov"));
    };
    const loop = () => {
      rx += (x - rx) * 0.16; ry += (y - ry) * 0.16;
      if (ring.current) ring.current.style.transform = `translate(${rx}px,${ry}px)`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("mousemove", move);
    raf = requestAnimationFrame(loop);
    return () => { window.removeEventListener("mousemove", move); cancelAnimationFrame(raf); document.body.classList.remove("has-cursor"); };
  }, []);
  return (<><div ref={ring} className="c-ring" /><div ref={dot} className="c-dot" /></>);
}

function Intro() {
  const [gone, setGone] = useState(false);
  useEffect(() => { const t = setTimeout(() => setGone(true), 2300); return () => clearTimeout(t); }, []);
  if (gone) return null;
  return (
    <div className="intro" aria-hidden="true">
      <div className="intro-in">
        <div className="intro-mark">H</div>
        <div className="intro-t">Hanish Lead Generation</div>
        <div className="intro-bar"><i /></div>
      </div>
    </div>
  );
}

type Sent = { subject: string; sent: { email: string; count: number }[]; failed: { email: string; error: string }[] };

export default function Page() {
  const [password, setPassword] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [type, setType] = useState("");
  const [perPerson, setPerPerson] = useState(200);
  const [emails, setEmails] = useState("");
  const [minRating, setMinRating] = useState(3.5);
  const [minReviews, setMinReviews] = useState(50);
  const [mobileOnly, setMobileOnly] = useState(false);
  const [grid, setGrid] = useState(6);

  const [busy, setBusy] = useState<"" | "search" | "send">("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [requests, setRequests] = useState(0);
  const [sent, setSent] = useState<Sent | null>(null);
  const stop = useRef(false);

  const list = useMemo(() => emails.split(/[\s,;]+/).filter(Boolean), [emails]);
  const want = perPerson * Math.max(list.length, 1);
  const ready = password && state.trim() && city.trim() && type.trim() && list.length > 0;
  const cost = (requests * 0.035).toFixed(2);

  async function api<T>(path: string, body: unknown): Promise<T> {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", "x-app-password": password }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error ?? `Error ${r.status}`), { status: r.status });
    return j as T;
  }

  async function find() {
    setErr(""); setSent(null); setLeads([]); setRequests(0); setDone(0); stop.current = false; setBusy("search");
    try {
      setMsg("Finding the city on Google Maps…");
      const { cells } = await api<{ cells: Rect[] }>("/api/plan", { city: city.trim(), state: state.trim(), grid });
      setTotal(cells.length);
      const found = new Map<string, Lead>();
      let next = 0, finished = 0, reqs = 0, fatal: Error | null = null;
      const worker = async () => {
        while (!stop.current && !fatal && found.size < want) {
          const i = next++;
          if (i >= cells.length) return;
          try {
            const r = await api<{ leads: Lead[]; requests: number }>("/api/search", { type: type.trim(), cell: cells[i], minRating, minReviews, mobileOnly });
            for (const l of r.leads) found.set(l.id, l);
            reqs += r.requests;
          } catch (e) {
            const er = e as Error & { status?: number };
            if (er.status === 401 || er.status === 403 || er.status === 429) fatal = er; // stop on password / key / quota problems
          }
          finished++;
          setDone(finished); setRequests(reqs); setLeads([...found.values()].slice(0, want));
          setMsg(`Searching the map… ${found.size} of ${want} leads found`);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      if (fatal) throw fatal;
      const out = [...found.values()].slice(0, want);
      setLeads(out);
      setMsg(out.length >= want ? `Done. ${out.length} leads ready.` : `Searched the whole city and found ${out.length}. Try a bigger grid, or a nearby city.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
      setMsg("");
    }
    setBusy("");
  }

  async function send() {
    setErr(""); setBusy("send");
    try {
      const r = await api<Sent>("/api/send", { leads, emails: list, perPerson, label: `${type} in ${city}` });
      setSent(r);
    } catch (e) { setErr(e instanceof Error ? e.message : "Sending failed"); }
    setBusy("");
  }

  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csvOf(leads)], { type: "text/csv" }));
    a.download = `leads-${city}-${type}.csv`.replace(/\s+/g, "-");
    a.click();
  }

  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <>
      <Cursor />
      <Intro />
      <div className="bg" aria-hidden="true"><i className="orb o1" /><i className="orb o2" /></div>
      <main className="wrap">
        <header className="top">
          <div className="brand"><span className="mark">H</span><span>Hanish Lead Generation</span></div>
          <span className="pill"><i className="dot" />Google Cloud</span>
        </header>

        <section className="hero">
          <h1>Find businesses that <em>need a website.</em></h1>
          <p>Search Google Maps in the cloud, keep only businesses with a phone, great reviews and no website, then email every caller their own list.</p>
        </section>

        <section className="card">
          <h2><b>1</b> Who are we hunting?</h2>
          <div className="grid2">
            <label>State<input value={state} onChange={(e) => setState(e.target.value)} placeholder="Telangana" /></label>
            <label>City<input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Hyderabad" /></label>
          </div>
          <label>Type of business<input value={type} onChange={(e) => setType(e.target.value)} placeholder="interior designers" /></label>
          <div className="grid3">
            <label>Leads per person<input type="number" min={10} max={1000} value={perPerson} onChange={(e) => setPerPerson(+e.target.value || 200)} /></label>
            <label>Min rating<input type="number" step={0.1} min={0} max={5} value={minRating} onChange={(e) => setMinRating(+e.target.value)} /></label>
            <label>Min reviews<input type="number" min={0} value={minReviews} onChange={(e) => setMinReviews(+e.target.value)} /></label>
          </div>
          <div className="row">
            <label className="chk"><input type="checkbox" checked={mobileOnly} onChange={(e) => setMobileOnly(e.target.checked)} /> Mobile numbers only</label>
            <label className="chk">Search depth
              <select value={grid} onChange={(e) => setGrid(+e.target.value)}>
                <option value={4}>Quick (16 areas)</option><option value={6}>Normal (36 areas)</option><option value={8}>Deep (64 areas)</option><option value={10}>Very deep (100 areas)</option>
              </select>
            </label>
          </div>

          <h2><b>2</b> Who gets the leads?</h2>
          <label>Email addresses <small>one per line, each gets {perPerson} different leads</small>
            <textarea rows={4} value={emails} onChange={(e) => setEmails(e.target.value)} placeholder={"intern1@gmail.com\nintern2@gmail.com\nintern3@gmail.com\nintern4@gmail.com"} />
          </label>
          <label>App password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="The password you set on Vercel" /></label>

          <button className="go hov" disabled={!ready || !!busy} onClick={find}>
            {busy === "search" ? "Searching…" : `Find ${want} leads`}
          </button>
          {busy === "search" && <button className="ghost" onClick={() => (stop.current = true)}>Stop</button>}
        </section>

        {(busy === "search" || leads.length > 0 || msg) && (
          <section className="card">
            <h2><b>3</b> Results</h2>
            <div className="bar"><i style={{ width: `${Math.min(100, Math.max(pct, (leads.length / want) * 100))}%` }} /></div>
            <p className="meta">{msg}</p>
            <div className="stats">
              <div><b>{leads.length}</b><span>leads</span></div>
              <div><b>{requests}</b><span>Google requests</span></div>
              <div><b>${cost}</b><span>approx. cost</span></div>
            </div>
            {leads.length > 0 && (
              <div className="tbl">
                <table>
                  <thead><tr><th>#</th><th>Business</th><th>Phone</th><th>★</th><th>Reviews</th></tr></thead>
                  <tbody>{leads.slice(0, 40).map((l, i) => (<tr key={l.id}><td>{i + 1}</td><td>{l.name}</td><td>{l.phone}</td><td>{l.rating}</td><td>{l.reviews}</td></tr>))}</tbody>
                </table>
                {leads.length > 40 && <p className="meta">Showing the first 40. The email and download have all {leads.length}.</p>}
              </div>
            )}
            {leads.length > 0 && busy !== "search" && (
              <div className="row">
                <button className="go hov" disabled={busy === "send" || !!sent} onClick={send}>{busy === "send" ? "Sending…" : sent ? "Sent" : `Email to ${list.length} ${list.length === 1 ? "person" : "people"}`}</button>
                <button className="ghost" onClick={download}>Download CSV</button>
              </div>
            )}
            {sent && (
              <div className="ok">
                <b>{sent.subject}</b>
                {sent.sent.map((s) => <div key={s.email}>✓ {s.email} · {s.count} leads</div>)}
                {sent.failed.map((s) => <div key={s.email} className="bad">✗ {s.email} · {s.error}</div>)}
              </div>
            )}
          </section>
        )}
        {err && <div className="err">{err}</div>}
        <footer>Made for Hanish Sahu · DataFlix</footer>
      </main>
    </>
  );
}
