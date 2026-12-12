// Choix des rendez-vous du diaporama en haut de l'accueil (utilisé par src/agenda.js, testé à part).

export function choisirProchains({ evenements = [], boutik = [], maraudes = [], max = 3 }) {
  const choix = evenements.slice(0, max);
  if (choix.length < max && boutik[0]) choix.push(boutik[0]);
  if (choix.length < max && maraudes[0]) choix.push(maraudes[0]);
  choix.push(...boutik.slice(1, 1 + max - choix.length));
  return choix;
}
// Décalages de maraudes (Pages CMS) : « 2026-12-26>2026-12-27 » déplace la maraude du 26 au 27,
// « 2026-12-26> » l'annule. Saisie libre des bénévoles : une ligne mal formée est ignorée.
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const lireIso = (t) => { const m = ISO.exec(String(t || "").trim()); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
const cle = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export function lireDecalages(texte) {
  const liste = [];
  for (const morceau of String(texte || "").split(",")) {
    const [a, b = ""] = morceau.split(">");
    const prevue = lireIso(a);
    if (!prevue) continue;
    liste.push({ prevue, nouvelle: lireIso(b) });
  }
  return liste;
}
// Mentions des maraudes (Pages CMS, ex. « Spéciale fêtes ») : JSON { "AAAA-MM-JJ": "texte" } porté par
// data-maraude-mentions. Illisible ou absent : aucune mention, la maraude s'affiche comme d'habitude.
export function lireMentions(texte) {
  const mentions = new Map();
  let brut;
  try { brut = JSON.parse(texte || "{}"); } catch { return mentions; }
  if (!brut || typeof brut !== "object") return mentions;
  for (const [jour, m] of Object.entries(brut)) {
    if (ISO.test(jour) && typeof m === "string" && m.trim()) mentions.set(jour, m.trim());
  }
  return mentions;
}
// Applique les décalages à des dates de la règle (sans doublon, triées). Une nouvelle date n'est ajoutée
// que si la maraude prévue fait partie de la liste, pour ne pas faire apparaître une maraude d'une autre période.
export function appliquerDecalages(dates, decalages = []) {
  const parPrevue = new Map(decalages.map((d) => [cle(d.prevue), d.nouvelle]));
  const vues = new Set();
  const sortie = [];
  for (const d of dates) {
    const k = cle(d);
    const x = parPrevue.has(k) ? parPrevue.get(k) : d;
    if (!x || vues.has(cle(x))) continue;
    vues.add(cle(x));
    sortie.push(new Date(x));
  }
  return sortie.sort((x, y) => x - y);
}
// Dates de maraude de la règle (première date + tous les N jours), décalages compris.
// Une maraude du jour n'est plus annoncée l'après-midi (c'est un déjeuner).
export function maraudesParRegle(debutIso, jours, today = new Date(), n = 3, decalages = []) {
  const debut = lireIso(debutIso);
  const pas = Number(jours);
  if (!debut || !(pas > 0)) return [];
  const j0 = new Date(today); if (j0.getHours() >= 15) j0.setDate(j0.getDate() + 1); j0.setHours(0, 0, 0, 0);
  // On part d'une période plus tôt : une maraude d'hier reportée à demain doit encore être annoncée.
  const de = new Date(j0); de.setDate(de.getDate() - pas);
  const a = new Date(j0); a.setDate(a.getDate() + pas * (n + decalages.length + 1));
  return maraudesEntre(debutIso, jours, de, a, decalages).filter((d) => d >= j0).slice(0, n);
}
// Dates de maraude de la règle comprises entre `de` et `a` (inclus), pour le calendrier : aucune avant la première.
export function maraudesEntre(debutIso, jours, de, a, decalages = []) {
  const debut = lireIso(debutIso);
  const pas = Number(jours);
  if (!debut || !(pas > 0)) return [];
  const borne = new Date(de); borne.setHours(0, 0, 0, 0);
  // Une période de marge de chaque côté pour les maraudes déplacées d'une semaine à l'autre.
  const tot = new Date(borne); tot.setDate(tot.getDate() - pas);
  const tard = new Date(a); tard.setDate(tard.getDate() + pas);
  const d = new Date(debut);
  while (d < tot) d.setDate(d.getDate() + pas);
  const dates = [];
  for (; d <= tard && dates.length < 400; d.setDate(d.getDate() + pas)) dates.push(new Date(d));
  return appliquerDecalages(dates, decalages).filter((x) => x >= borne && x <= a);
}
