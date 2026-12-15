// Flux iCalendar public de l'agenda (maraudes + événements) : https://www.brasouverts.bzh/agenda.ics
// Mêmes sources que la page : la règle des maraudes de content/site.json (Pages CMS) et les événements
// publiés sur le site Bras Ouverts dans l'admin de l'église (Worker eglise-app). Aucune donnée d'inscrit.
import site from "../content/site.json";
import { buildEventList, isoDay, AGENDA_BRAS_OUVERTS, SOURCE_LES_DEUX } from "../src/agenda-moteur.js";
import { calendrier } from "../lib/ical.js";
import { ouvertures, plageLisible, lireReseau } from "../src/boutik-dates.js";

const API = "https://eglise-app.belletonv.workers.dev";
const ENTETES = {
  "Content-Type": "text/calendar; charset=utf-8",
  "Cache-Control": "public, max-age=3600",
  "Access-Control-Allow-Origin": "*",
};

const iso = (t) => { const j = String(t || "").trim().slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(j) ? j : ""; };

async function lire(source) {
  const res = await fetch(`${API}/api/church-events?source=${source}&include_exceptions=1&size=100`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function onRequest({ request }) {
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Méthode non autorisée", { status: 405, headers: { Allow: "GET, HEAD, OPTIONS", "Access-Control-Allow-Origin": "*" } });
  const pr = (site.site || {}).prochains || {};
  const regle = iso(pr.maraudeDebut) && Number(pr.maraudeJours) > 0
    ? { debut: iso(pr.maraudeDebut), jours: Number(pr.maraudeJours),
        decalages: (Array.isArray(pr.maraudeDecalages) ? pr.maraudeDecalages : []).map((d) => ({ prevue: iso(d?.prevue), nouvelle: iso(d?.nouvelle), mention: String(d?.mention || "").trim().slice(0, 80) })) }
    : null;
  let brut;
  try {
    const [propres, deux] = await Promise.allSettled([lire(AGENDA_BRAS_OUVERTS), lire(SOURCE_LES_DEUX)]);
    if (propres.status === "rejected") throw propres.reason;
    brut = [...propres.value];
    if (deux.status === "fulfilled") { const ids = new Set(brut.map((e) => e.id)); for (const e of deux.value) if (!ids.has(e.id)) brut.push(e); }
  } catch (e) {
    // Agenda injoignable : pas de flux vide (un client effacerait les événements), on demande de réessayer.
    console.error("agenda.ics: agenda injoignable", e?.name || "erreur");
    return new Response("Agenda momentanément indisponible", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "300", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });
  }
  const evenements = buildEventList(brut, { agenda: AGENDA_BRAS_OUVERTS })
    .map((e) => ({ ...e, jour: isoDay(e.date), jourFin: e.dateFin ? isoDay(e.dateFin) : "" }));
  // Ouvertures de la P'tite Boutik (sa base) : facultatives, le flux sort sans elles si elle ne répond pas.
  let boutik = [];
  try {
    const { h, fermetures, extras } = await lireReseau();
    const plage = h.plage || "10h00 – 17h30";
    boutik = ouvertures({ regles: Array.isArray(h.regles) && h.regles.length ? h.regles : undefined, fermetures, extras, mois: 6 })
      .map((o) => ({ date: isoDay(o.date), motif: o.motif, horaires: plageLisible(o.horaires || plage) }));
  } catch (e) {
    console.error("agenda.ics: boutique injoignable", e?.name || "erreur");
  }
  const corps = calendrier({ regle, evenements, boutik, maintenant: new Date() });
  return new Response(request.method === "HEAD" ? null : corps, { headers: ENTETES });
}
