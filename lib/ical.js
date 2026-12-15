// Flux iCalendar (RFC 5545) de l'agenda : fonctions pures, testées dans tests/ical.test.js.
// La maraude récurrente est une série (RRULE) ; les maraudes déplacées, annulées ou « particulières » du
// Pages CMS (prochains.maraudeDecalages) deviennent EXDATE + occurrences modifiées (RECURRENCE-ID).
export const SITE = "https://www.brasouverts.bzh";
const TZ = "Europe/Paris";
// Maraude : mêmes horaires que ceux annoncés aux bénévoles. Lieu : seulement la ville (le point de rendez-vous
// n'est pas public sur le site).
export const MARAUDE = { debut: "12:00", fin: "14:00", lieu: "Morlaix", titre: "Maraude Bras Ouverts" };

export const VTIMEZONE = [
  "BEGIN:VTIMEZONE", `TZID:${TZ}`,
  "BEGIN:STANDARD", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "END:STANDARD",
  "BEGIN:DAYLIGHT", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "END:DAYLIGHT",
  "END:VTIMEZONE",
];

export const echapper = (t) => String(t ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// Lignes de 75 octets au plus, suite précédée d'une espace (coupe sans casser un caractère UTF-8).
export function plier(ligne) {
  const enc = new TextEncoder();
  if (enc.encode(ligne).length <= 75) return ligne;
  const morceaux = []; let cur = "", n = 0, max = 75;
  for (const c of ligne) {
    const o = enc.encode(c).length;
    if (n + o > max) { morceaux.push(cur); cur = ""; n = 0; max = 74; }
    cur += c; n += o;
  }
  morceaux.push(cur);
  return morceaux.join("\r\n ");
}
const compact = (iso) => iso.replace(/-/g, "");                       // 2026-12-26 -> 20261226
const heureCompacte = (h) => `${h.slice(0, 5).replace(":", "")}00`;     // 12:00 -> 120000
const local = (iso, h) => `${compact(iso)}T${heureCompacte(h)}`;
const ajouterJours = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

function vevent(champs) {
  return ["BEGIN:VEVENT", ...champs.filter(Boolean), "END:VEVENT"];
}
const dtLocal = (nom, iso, h) => `${nom};TZID=${TZ}:${local(iso, h)}`;

// regle : { debut: "2026-11-14", jours: 14, decalages: [{prevue, nouvelle, mention}] } (nouvelle vide = annulée)
export function maraudes(regle, maintenant, horizonJours = 400) {
  if (!regle || !/^\d{4}-\d{2}-\d{2}$/.test(regle.debut) || !(Number(regle.jours) > 0)) return { lignes: [], dates: new Set() };
  const pas = Number(regle.jours);
  const uid = "maraude-serie@brasouverts.bzh";
  const dtstamp = stamp(maintenant);
  const lignes = [];
  const exdates = [], overrides = [], dates = new Set();
  const decalages = (regle.decalages || []).filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(d.prevue || ""));
  for (const d of decalages) {
    const nouvelle = /^\d{4}-\d{2}-\d{2}$/.test(d.nouvelle || "") ? d.nouvelle : (d.mention ? d.prevue : "");
    const mention = String(d.mention || "").trim();
    if (nouvelle === d.prevue && !mention) continue;
    if (!nouvelle) { exdates.push(d.prevue); continue; }                 // annulée
    overrides.push({ prevue: d.prevue, nouvelle, mention });
  }
  const sommaire = (m) => (m ? `${MARAUDE.titre} · ${m}` : MARAUDE.titre);
  const corps = (mention) => [
    `SUMMARY:${echapper(sommaire(mention))}`, `LOCATION:${echapper(MARAUDE.lieu)}`,
    `DESCRIPTION:${echapper(`${mention ? `${mention}. ` : ""}Maraude de l'association Bras Ouverts à Morlaix, de 12 h à 14 h. Plus d'infos : ${SITE}/#maraudes`)}`,
    `URL:${SITE}/#maraudes`, "STATUS:CONFIRMED", "TRANSP:TRANSPARENT"];
  // La série. Les occurrences déplacées ou annulées en sont retirées (EXDATE).
  const retirees = [...exdates, ...overrides.map((o) => o.prevue)];
  lignes.push(...vevent([
    `UID:${uid}`, `DTSTAMP:${dtstamp}`,
    dtLocal("DTSTART", regle.debut, MARAUDE.debut), dtLocal("DTEND", regle.debut, MARAUDE.fin),
    `RRULE:FREQ=DAILY;INTERVAL=${pas}`,
    ...exdates.map((d) => dtLocal("EXDATE", d, MARAUDE.debut)),
    ...corps(""),
  ]));
  // Occurrences modifiées (mention particulière, ou date déplacée) : leur propre événement, rattaché à la série.
  for (const o of overrides) {
    lignes.push(...vevent([
      `UID:${uid}`, `DTSTAMP:${dtstamp}`, dtLocal("RECURRENCE-ID", o.prevue, MARAUDE.debut),
      dtLocal("DTSTART", o.nouvelle, MARAUDE.debut), dtLocal("DTEND", o.nouvelle, MARAUDE.fin), ...corps(o.mention),
    ]));
  }
  // Dates couvertes par la série (pour ne pas doubler une maraude saisie aussi dans l'agenda).
  const [y, m, d] = regle.debut.split("-").map(Number);
  const debut = Date.UTC(y, m - 1, d);
  for (let k = 0; k * pas <= horizonJours + 3650; k++) { const iso = new Date(debut + k * pas * 86400000).toISOString().slice(0, 10); if (!retirees.includes(iso)) dates.add(iso); if (k > 600) break; }
  for (const o of overrides) dates.add(o.nouvelle);
  return { lignes, dates };
}

// ev : événement de l'agenda (forme de mapEvent) avec date en AAAA-MM-JJ dans ev.jour et ev.jourFin.
export function evenement(ev, maintenant) {
  const jour = ev.jour, fin = ev.jourFin && ev.jourFin > jour ? ev.jourFin : jour;
  const h = (x) => (typeof x === "string" && /^\d{1,2}:\d{2}/.test(x) ? x.padStart(5, "0") : null);
  const debut = h(ev.heure);
  const lien = /^https?:\/\//i.test(String(ev.lien || "").trim()) ? String(ev.lien).trim() : "";
  const infos = [ev.description, lien ? `Plus d'infos : ${lien}` : `Plus d'infos : ${SITE}/#agenda`].filter(Boolean).join("\n\n");
  const dates = debut
    ? [dtLocal("DTSTART", jour, debut), dtLocal("DTEND", fin, h(ev.fin) || ajouterHeures(debut, 2))]
    : [`DTSTART;VALUE=DATE:${compact(jour)}`, `DTEND;VALUE=DATE:${compact(ajouterJours(fin, 1))}`];
  return vevent([
    `UID:evenement-${ev.id}-${jour}@brasouverts.bzh`, `DTSTAMP:${stamp(maintenant)}`, ...dates,
    `SUMMARY:${echapper(`${ev.emoji ? `${ev.emoji} ` : ""}${ev.titre || "Événement"}`)}`,
    ev.lieu ? `LOCATION:${echapper(/morlaix/i.test(ev.lieu) ? ev.lieu : `${ev.lieu}, Morlaix`)}` : `LOCATION:${echapper("Morlaix")}`,
    `DESCRIPTION:${echapper(infos)}`, `URL:${lien || `${SITE}/#agenda`}`, "STATUS:CONFIRMED",
  ]);
}
function ajouterHeures(hhmm, n) {
  const [h, m] = hhmm.split(":").map(Number);
  const t = Math.min(h * 60 + m + n * 60, 23 * 60 + 59);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

// Ouverture de la P'tite Boutik : journée entière, lieu Morlaix, horaires dans la description.
// o = { date: "AAAA-MM-JJ", motif, horaires } (forme de ouvertures() dans src/boutik-dates.js).
export function ouvertureBoutik(o, maintenant) {
  const titre = o.motif || "Ouverture de la P’tite Boutik";
  const infos = [o.horaires ? `Horaires : ${o.horaires}` : "", `La P’tite Boutik Solidaire, à Morlaix. Plus d'infos : ${SITE}/boutik/`].filter(Boolean).join("\n\n");
  return vevent([
    `UID:boutik-${o.date}@brasouverts.bzh`, `DTSTAMP:${stamp(maintenant)}`,
    `DTSTART;VALUE=DATE:${compact(o.date)}`, `DTEND;VALUE=DATE:${compact(ajouterJours(o.date, 1))}`,
    `SUMMARY:${echapper(titre)}`, `LOCATION:${echapper("Morlaix")}`,
    `DESCRIPTION:${echapper(infos)}`, `URL:${SITE}/boutik/`, "STATUS:CONFIRMED", "TRANSP:TRANSPARENT",
  ]);
}

export function calendrier({ regle, evenements = [], boutik = [], maintenant = new Date() }) {
  const { lignes: serie, dates } = maraudes(regle, maintenant);
  const lignes = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bras Ouverts//Agenda//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Bras Ouverts", `X-WR-TIMEZONE:${TZ}`, "X-WR-CALDESC:Maraudes et événements de l'association Bras Ouverts à Morlaix",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
    ...VTIMEZONE, ...serie,
  ];
  for (const ev of evenements) {
    // Une maraude saisie dans l'agenda à une date déjà couverte par la série n'est pas doublée.
    if (/maraude/i.test(ev.titre || "") && dates.has(ev.jour)) continue;
    lignes.push(...evenement(ev, maintenant));
  }
  for (const o of boutik) lignes.push(...ouvertureBoutik(o, maintenant));
  lignes.push("END:VCALENDAR");
  return lignes.map(plier).join("\r\n") + "\r\n";
}
