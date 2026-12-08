// /boutik/stockage/… : stockage des photos de la P'tite Boutik (ancien Worker petite-boutik-storage).
import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/boutik/stockage/[[path]].js";

const kv = () => {
  const m = new Map();
  return {
    m,
    async put(k, v, o) { m.set(k, { v, meta: o?.metadata }); },
    async get(k) { return m.get(k)?.v ?? null; },
    async getWithMetadata(k) { const x = m.get(k); return { value: x ? x.v : null, metadata: x?.meta }; },
    async delete(k) { m.delete(k); },
  };
};
const req = (chemin, init, env) => onRequest({ request: new Request("https://bras-ouverts.pages.dev" + chemin, init), env });

test("lecture publique d'une photo, ancienne ou nouvelle", async () => {
  const env = { PETITE_BOUTIK_IMAGES: kv() };
  env.PETITE_BOUTIK_IMAGES.m.set("123-abc.jpg", { v: new Uint8Array([1, 2, 3]).buffer, meta: { contentType: "image/jpeg" } });
  const r = await req("/boutik/stockage/files/123-abc.jpg", {}, env);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "image/jpeg");
  assert.equal((await r.arrayBuffer()).byteLength, 3);
  assert.equal((await req("/boutik/stockage/files/absente.jpg", {}, env)).status, 404);
});

test("envoi, suppression et IA exigent un admin connecté", async () => {
  const env = { PETITE_BOUTIK_IMAGES: kv() };
  for (const [chemin, method] of [["/boutik/stockage/upload", "POST"], ["/boutik/stockage/files/x.jpg", "DELETE"], ["/boutik/stockage/suggest", "POST"]]) {
    const r = await req(chemin, { method, body: method === "POST" ? "{}" : undefined }, env);
    assert.equal(r.status, 401, chemin);
  }
});

test("CORS : l'adresse de l'association est acceptée", async () => {
  const r = await req("/boutik/stockage/upload", { method: "OPTIONS", headers: { Origin: "https://brasouverts.bzh" } }, { PETITE_BOUTIK_IMAGES: kv() });
  assert.equal(r.headers.get("access-control-allow-origin"), "https://brasouverts.bzh");
});

test("sans liaison KV : 503 explicite", async () => {
  assert.equal((await req("/boutik/stockage/files/x.jpg", {}, {})).status, 503);
});
