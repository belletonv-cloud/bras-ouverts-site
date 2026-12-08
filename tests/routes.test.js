// Quota Cloudflare (100 000 appels de fonction par jour pour tout le compte) : la boutique est servie en fichiers
// statiques ; seules l'API et le stockage des photos de la boutique sont des fonctions (une boucle de chargement
// d'image relayée par une fonction l'a épuisé le 14/11/2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const routes = JSON.parse(readFileSync("dist/_routes.json", "utf8"));
const redirects = readFileSync("dist/_redirects", "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#"));

test("les fonctions ne couvrent que l'API et le stockage des photos de la boutique", () => {
  assert.deepEqual([...routes.include].sort(), ["/api/*", "/boutik/stockage/*"]);
});

test("plus aucun renvoi vers l'ancien site de la boutique", () => {
  assert.ok(!redirects.some((l) => l.includes("petite-boutik-solidaire.pages.dev")));
});
