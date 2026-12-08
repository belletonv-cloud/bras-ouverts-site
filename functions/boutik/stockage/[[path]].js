// /boutik/stockage/… : photos de la P'tite Boutik (KV PETITE_BOUTIK_IMAGES) et suggestions IA (liaison AI),
// le même code que l'ancien Worker petite-boutik-storage (boutik/worker/src/index.js), servi ici sur la même
// origine que l'admin (/boutik/admin). Lecture des photos publique ; envoi, suppression et IA réservés aux
// admins connectés (jeton Firebase du projet la-petite-boutik).
// Liaisons à créer dans le projet Pages : KV « PETITE_BOUTIK_IMAGES » (même espace que l'ancien Worker) et Workers AI « AI ».
import { traiter } from "../../../boutik/worker/src/index.js";

export const PREFIXE = "/boutik/stockage";

export async function onRequest({ request, env }) {
  if (!env.PETITE_BOUTIK_IMAGES) {
    console.error("boutik/stockage : liaison KV PETITE_BOUTIK_IMAGES absente");
    return new Response(JSON.stringify({ error: "Stockage des photos non configuré" }), { status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  return traiter(request, env, PREFIXE);
}
