// Prochaines ouvertures de la P'tite Boutik (src/boutik-dates.js) et bandeau « Prochains événements ».
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ouvertures, champs } from "../src/boutik-dates.js";

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

test("1ers et 3es mercredis et samedis, fermeture retirée, ouverture exceptionnelle ajoutée", () => {
  const dates = ouvertures({
    today: new Date(2026, 10, 14),
    mois: 1,
    fermetures: [{ date: "2026-12-05" }],
    extras: [{ date: "2026-11-28", horaires: "14h – 17h" }],
  }).map((d) => iso(d.date) + (d.horaires ? ` ${d.horaires}` : ""));
  assert.deepEqual(dates, ["2026-11-18", "2026-11-21", "2026-11-28 14h – 17h", "2026-12-02", "2026-12-16", "2026-12-19"].filter((x) => x <= "2026-12-14"));
});

test("les valeurs Firestore (format REST) sont décodées", () => {
  const h = champs({ plage: { stringValue: "10h – 17h" }, regles: { arrayValue: { values: [{ mapValue: { fields: { jour: { integerValue: "3" }, semaines: { arrayValue: { values: [{ integerValue: "2" }] } } } } }] } } });
  assert.deepEqual(h, { plage: "10h – 17h", regles: [{ jour: 3, semaines: [2] }] });
});

const datesDemandees = (sorte) => JSON.parse(readFileSync("content/site.json", "utf8")).blocks
  .some((b) => b.afficherDates !== false && (b.items || []).some((i) => i.visible !== false && i.dates === sorte));
test("la page a le bloc des prochains événements, les dates de la boutique et des maraudes (date seule)", () => {
  const html = readFileSync("dist/index.html", "utf8");
  assert.match(html, /<section class="prochains" data-api="https:\/\/eglise-app\.belletonv\.workers\.dev" data-max="3"/);
  assert.ok(html.indexOf('class="prochains"') < html.indexOf('class="hero"'), "le bloc est tout en haut");
  // Les dates sous chaque carte sont un choix de contenu (Pages CMS) : on vérifie seulement celles demandées.
  if (datesDemandees("boutik")) assert.match(html, /data-dates="boutik"/);
  if (datesDemandees("maraude")) assert.match(html, /data-dates="maraude" data-api="[^"]+" data-max="3" data-maraude-debut="2026-11-14" data-maraude-jours="14"/, "prochaines maraudes sous les cartes, avec la règle");
  else assert.doesNotMatch(html, /data-dates=/, "dates sous les cartes désactivées dans Pages CMS");
  assert.match(html, /class="agenda" [^>]*data-maraude-debut="2026-11-14" data-maraude-jours="14"/, "le calendrier connaît la règle");
  assert.match(html, /lg-maraude/);
  assert.doesNotMatch(html, /js-mail/, "plus d'adresse e-mail affichée");
});

test("le menu commun est publié pour la boutique (menu.json)", () => {
  const { liens } = JSON.parse(readFileSync("dist/menu.json", "utf8"));
  assert.ok(liens.length >= 3);
  for (const l of liens) assert.match(l.url, /^(\/|https?:)/, "liens absolus, utilisables depuis /boutik/");
  assert.ok(liens.some((l) => l.url === "/boutik/"));
});

import { choisirProchains, maraudesParRegle, maraudesEntre } from "../src/prochains.js";
const E = (n) => Array.from({ length: n }, (_, i) => `evenement${i + 1}`);
const B = ["boutik1", "boutik2", "boutik3"];
const M = ["maraude1", "maraude2"];
test("diaporama : priorité aux événements, puis boutique, puis maraude", () => {
  assert.deepEqual(choisirProchains({ evenements: E(4), boutik: B, maraudes: M }), ["evenement1", "evenement2", "evenement3"]);
  assert.deepEqual(choisirProchains({ evenements: E(2), boutik: B, maraudes: M }), ["evenement1", "evenement2", "boutik1"]);
  assert.deepEqual(choisirProchains({ evenements: E(1), boutik: B, maraudes: M }), ["evenement1", "boutik1", "maraude1"]);
  assert.deepEqual(choisirProchains({ evenements: [], boutik: B, maraudes: M }), ["boutik1", "maraude1", "boutik2"]);
  assert.deepEqual(choisirProchains({ evenements: [], boutik: B, maraudes: [] }), ["boutik1", "boutik2", "boutik3"]);
});
test("maraudes par défaut : tous les 14 jours depuis le 14 novembre 2026", () => {
  const d = maraudesParRegle("2026-11-14", 14, new Date(2026, 10, 20)).map(iso);
  assert.deepEqual(d, ["2026-11-28", "2026-12-12", "2026-12-26"]);
  assert.equal(maraudesParRegle("2026-11-14", 14, new Date(2026, 10, 14)).map(iso)[0], "2026-11-14");
  assert.deepEqual(maraudesParRegle("", 14), []);
});
test("maraudes du calendrier : de la première date jusqu'à la borne, aucune avant", () => {
  const d = maraudesEntre("2026-11-14", 14, new Date(2025, 10, 1), new Date(2027, 0, 31)).map(iso);
  assert.deepEqual(d, ["2026-11-14", "2026-11-28", "2026-12-12", "2026-12-26", "2027-01-09", "2027-01-23"]);
  assert.deepEqual(maraudesEntre("2026-11-14", 14, new Date(2026, 11, 1), new Date(2026, 11, 31)).map(iso), ["2026-12-12", "2026-12-26"]);
  assert.deepEqual(maraudesEntre("", 14, new Date(), new Date()), []);
});
test("encart bleu Événements avec ses prochaines dates", () => {
  const html = readFileSync("dist/index.html", "utf8");
  assert.match(html, /porte porte-bleu/);
  if (datesDemandees("evenements")) assert.match(html, /data-dates="evenements"/);
  assert.match(html, /data-maraude-debut="2026-11-14" data-maraude-jours="14"/);
});

import { buildEventList, agendaDe } from "../src/agenda-moteur.js";
test("un événement publié sur les deux sites apparaît dans l'agenda de Bras Ouverts", () => {
  const ev = (o) => ({ id: 1, title: "x", start_date: "2099-01-01", end_date: null, repeat_period: null, status: "active", exceptions: [], ...o });
  const liste = [ev({ id: 1, title: "Culte" }), ev({ id: 2, title: "Fête", source: "cieux-et-bras-ouverts" }), ev({ id: 3, title: "Ciné", source: "bras-ouverts" })];
  assert.equal(agendaDe(liste[1]), "les-deux");
  assert.deepEqual(buildEventList(liste, { agenda: "bras-ouverts" }).map((e) => e.titre).sort(), ["Ciné", "Fête"]);
});

test("motif et horaires saisis dans l'admin de la boutique sur un jour habituel (ex. portes ouvertes)", () => {
  const res = ouvertures({
    today: new Date(2026, 10, 14),
    mois: 1,
    extras: [
      { date: "2026-11-21", label: "Journée portes ouvertes", horaires: "10h00 – 18h30" },
      { date: "2026-11-28", label: "Ouverture exceptionnelle", horaires: "" },
      { date: "2026-11-29", label: "Marché de Noël", horaires: "14h – 17h" },
    ],
  });
  const le = (j) => res.find((d) => iso(d.date) === j);
  assert.deepEqual({ ...le("2026-11-21"), date: undefined }, { date: undefined, horaires: "10h00 – 18h30", motif: "Journée portes ouvertes", exceptionnelle: false });
  assert.equal(le("2026-11-28").motif, "", "« Ouverture exceptionnelle » n'est pas répété comme motif");
  assert.equal(le("2026-11-28").exceptionnelle, true);
  assert.equal(le("2026-11-29").motif, "Marché de Noël");
  assert.equal(le("2026-11-18").motif, "");
});

test("maraudes : une date décalée ou annulée dans Pages CMS remplace celle de la règle", async () => {
  const { maraudesParRegle, maraudesEntre, lireDecalages } = await import("../src/prochains.js");
  const dec = lireDecalages("2026-12-26>2026-12-27,2027-01-09>,n'importe quoi");
  assert.equal(dec.length, 2);
  const auj = new Date(2026, 11, 2, 10);
  assert.deepEqual(maraudesParRegle("2026-11-14", 14, auj, 3).map(iso), ["2026-12-12", "2026-12-26", "2027-01-09"]);
  assert.deepEqual(maraudesParRegle("2026-11-14", 14, auj, 3, dec).map(iso), ["2026-12-12", "2026-12-27", "2027-01-23"]);
  // Calendrier de décembre : la maraude du 26 est passée au 27.
  assert.deepEqual(maraudesEntre("2026-11-14", 14, new Date(2026, 11, 1), new Date(2026, 11, 31), dec).map(iso), ["2026-12-12", "2026-12-27"]);
  // Une maraude du 30 novembre avancée au 1er décembre reste dans le calendrier de décembre.
  assert.deepEqual(maraudesEntre("2026-11-14", 14, new Date(2026, 11, 1), new Date(2026, 11, 31), lireDecalages("2026-11-28>2026-12-01")).map(iso), ["2026-12-01", "2026-12-12", "2026-12-26"]);
  // Reportée de la veille au lendemain : encore annoncée.
  assert.deepEqual(maraudesParRegle("2026-11-14", 14, new Date(2026, 10, 29, 10), 1, lireDecalages("2026-11-28>2026-11-30")).map(iso), ["2026-11-30"]);
});

test("Pages CMS : décalages publiés et dates sous les cartes désactivables", async () => {
  const yml = readFileSync(".pages.yml", "utf8");
  assert.match(yml, /name: maraudeDecalages/);
  assert.match(yml, /name: afficherDates/);
  const js = readFileSync("build.mjs", "utf8");
  assert.match(js, /b\.afficherDates === false \? "" : prochainesDates\(i\.dates\)/);
  assert.match(js, /data-maraude-decalages=/);
});

test("page « Nous soutenir » : RIB avec boutons Copier, lien dans le menu et la barre du bas", () => {
  const html = readFileSync("dist/soutenir/index.html", "utf8");
  assert.match(html, /data-copier="FR4330002058350000070683F16" data-quoi="IBAN"/);
  assert.match(html, /<script src="\/copier\.js" defer>/);
  assert.match(html, /<a href="\/soutenir\/" aria-current="page">/);
  assert.match(html, /<a href="\/#agenda"/, "depuis cette page, les ancres mènent à l'accueil");
  const accueil = readFileSync("dist/index.html", "utf8");
  assert.match(accueil, /<a href="\/soutenir\/" data-ico="soutenir">/);
  assert.match(accueil, /<article id="maraudes" class="porte/);
  const { barre } = JSON.parse(readFileSync("dist/menu.json", "utf8"));
  assert.ok(barre.some((b) => b.url === "/soutenir/"));
});

test("agenda : liste du mois sous le calendrier désactivable (un jour touché montre son détail)", () => {
  assert.match(readFileSync(".pages.yml", "utf8"), /name: listeMois/);
  const html = readFileSync("dist/index.html", "utf8");
  const sans = JSON.parse(readFileSync("content/site.json", "utf8")).blocks.some((b) => b.type === "agenda" && b.listeMois === false);
  assert.equal(/class="agenda"[^>]*data-liste="jour"/.test(html), sans);
  assert.match(readFileSync("src/agenda.js", "utf8"), /dataset\.liste === "jour"/);
});

test("maraudes : une mention (ex. « Spéciale fêtes ») accompagne la date, sans la décaler ni l'annuler", async () => {
  const { lireMentions, maraudesEntre, lireDecalages } = await import("../src/prochains.js");
  const m = lireMentions('{"2026-12-26":" Spéciale fêtes ","pas une date":"x","2027-01-09":""}');
  assert.deepEqual([...m], [["2026-12-26", "Spéciale fêtes"]]);
  assert.equal(lireMentions("{pas du json").size, 0);
  assert.equal(lireMentions("").size, 0);
  // La page publiée porte la mention du 26 décembre et ne décale pas cette maraude.
  const html = readFileSync("dist/index.html", "utf8");
  const attr = /data-maraude-mentions="([^"]*)"/.exec(html);
  assert.ok(attr, "mentions des maraudes dans la page");
  const mentions = lireMentions(attr[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'"));
  assert.equal(mentions.get("2026-12-26"), "Spéciale fêtes");
  const dec = lireDecalages((/data-maraude-decalages="([^"]*)"/.exec(html) || [])[1]);
  assert.deepEqual(maraudesEntre("2026-11-14", 14, new Date(2026, 11, 1), new Date(2026, 11, 31), dec).map(iso), ["2026-12-12", "2026-12-26"]);
  const yml = readFileSync(".pages.yml", "utf8");
  assert.match(yml, /name: mention, label: "Mention/);
});

test("plage d'horaires de la boutique : tiret long et espaces insécables, jamais coupée", async () => {
  const { plageLisible } = await import("../src/boutik-dates.js");
  const n = "\u00a0", t = "–";
  assert.equal(plageLisible("10h - 18h"), `10h${n}${t}${n}18h`);
  assert.equal(plageLisible("14h-17h"), `14h${n}${t}${n}17h`);
  assert.equal(plageLisible("10h00 – 17h30"), `10h00${n}${t}${n}17h30`);
  assert.equal(plageLisible("10 h 30 - 12 h"), `10${n}h${n}30${n}${t}${n}12${n}h`);
  assert.equal(plageLisible("Matin et après-midi"), "Matin et après-midi");
  assert.equal(plageLisible(""), "");
  assert.equal(plageLisible(undefined), "");
});
