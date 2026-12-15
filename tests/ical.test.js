import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calendrier, plier, echapper } from "../lib/ical.js";

const maintenant = new Date("2026-12-15T12:00:00Z");
const regle = { debut: "2026-11-14", jours: 14, decalages: [{ prevue: "2026-12-26", nouvelle: "2026-12-26", mention: "Spéciale fêtes" }, { prevue: "2027-01-09", nouvelle: "", mention: "" }] };

test("la maraude est une série RRULE avec exception et occurrence particulière", () => {
  const ics = calendrier({ regle, maintenant });
  assert.match(ics, /RRULE:FREQ=DAILY;INTERVAL=14/);
  assert.match(ics, /DTSTART;TZID=Europe\/Paris:20261114T120000/);
  assert.match(ics, /DTEND;TZID=Europe\/Paris:20261114T140000/);
  assert.match(ics, /EXDATE;TZID=Europe\/Paris:20270109T120000/);
  assert.doesNotMatch(ics, /EXDATE[^\r]*20261226/);
  assert.match(ics, /RECURRENCE-ID;TZID=Europe\/Paris:20261226T120000/);
  assert.match(ics, /SUMMARY:Maraude Bras Ouverts · Spéciale fêtes/);
  assert.match(ics, /BEGIN:VTIMEZONE/);
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});

test("un événement a un UID stable, un lieu à Morlaix et son lien", () => {
  const ev = { id: 7, titre: "Ciné goûter", jour: "2027-02-03", jourFin: "", heure: "14:30:00", fin: null, lieu: "Salle des fêtes", lien: "https://exemple.org/x", description: "Pour les enfants, avec goûter" };
  const a = calendrier({ regle, evenements: [ev], maintenant }), b = calendrier({ regle, evenements: [ev], maintenant: new Date("2027-01-01") });
  const uid = (t) => /UID:(evenement-7[^\r]*)/.exec(t)[1];
  assert.equal(uid(a), uid(b));
  assert.match(a, /LOCATION:Salle des fêtes\\, Morlaix/);
  assert.match(a, /URL:https:\/\/exemple.org\/x/);
  assert.match(a, /DTEND;TZID=Europe\/Paris:20270203T163000/);
});

test("une maraude saisie à une date déjà couverte n'est pas doublée", () => {
  const ev = { id: 9, titre: "Maraude", jour: "2026-11-28", heure: "12:00", lieu: null };
  assert.ok(!calendrier({ regle, evenements: [ev], maintenant }).includes("evenement-9"));
});

test("lignes pliées à 75 octets et caractères échappés", () => {
  for (const l of plier("DESCRIPTION:" + "é".repeat(100)).split("\r\n")) assert.ok(new TextEncoder().encode(l).length <= 75);
  assert.equal(echapper("a,b;c\nd"), "a\\,b\;c\\nd");
});

test("la fonction envoie les bons en-têtes et la page propose le lien discret", () => {
  const f = readFileSync("functions/agenda.ics.js", "utf8");
  assert.match(f, /text\/calendar; charset=utf-8/);
  assert.match(f, /public, max-age=3600/);
  assert.match(f, /Access-Control-Allow-Origin": "\*"/);
  assert.match(f, /AbortSignal\.timeout/);
  const html = readFileSync("dist/index.html", "utf8");
  assert.match(html, /href="webcal:\/\/www\.brasouverts\.bzh\/agenda\.ics"/);
  assert.match(html, /calendar\.google\.com\/calendar\/r\?cid=webcal:\/\/www\.brasouverts\.bzh\/agenda\.ics/);
  assert.ok(JSON.parse(readFileSync("dist/_routes.json", "utf8")).include.includes("/agenda.ics"));
});

test("les ouvertures de la boutique sont des journées entières avec leurs horaires", () => {
  const ics = calendrier({ regle, boutik: [{ date: "2027-01-06", motif: "Journée portes ouvertes", horaires: "10h – 18h" }], maintenant });
  assert.match(ics, /UID:boutik-2027-01-06@brasouverts\.bzh/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270106/);
  assert.match(ics, /DTEND;VALUE=DATE:20270107/);
  assert.match(ics, /SUMMARY:Journée portes ouvertes/);
  assert.match(ics, /Horaires : 10h – 18h/);
});
