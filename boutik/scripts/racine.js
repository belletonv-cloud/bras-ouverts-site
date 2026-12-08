#!/usr/bin/env node
// Après `vite build` (sortie dans boutik/dist/boutik) :
// 1. pose une vraie copie de index.html dans chaque page de l'application (/boutik/admin, /boutik/galerie…) :
//    Cloudflare Pages répondait 404 malgré la règle de réécriture de _redirects ;
// 2. assemble la boutique dans le dist/ du site Bras Ouverts (racine du dépôt, déjà construit par build.mjs) :
//    copie de dist/boutik, puis ajout des en-têtes (racine/_headers) et des réécritures (racine/_redirects)
//    de la boutique À LA FIN des fichiers du site. La racine du domaine (/, /sw.js, /robots.txt, favicon)
//    reste celle du site : rien de la boutique n'y est posé.
import fs from 'node:fs'
import path from 'node:path'

const PAGES = ['admin', 'galerie', 'mentions']
const index = fs.readFileSync('dist/boutik/index.html')
for (const p of PAGES) {
  fs.mkdirSync(`dist/boutik/${p}`, { recursive: true })
  fs.writeFileSync(`dist/boutik/${p}/index.html`, index)
}

const SITE = path.resolve('..', 'dist')
fs.mkdirSync(SITE, { recursive: true })
fs.rmSync(path.join(SITE, 'boutik'), { recursive: true, force: true })
fs.cpSync('dist/boutik', path.join(SITE, 'boutik'), { recursive: true })
for (const f of ['_headers', '_redirects']) {
  const cible = path.join(SITE, f)
  const avant = fs.existsSync(cible) ? fs.readFileSync(cible, 'utf8').replace(/\n*$/, '\n\n') : ''
  fs.writeFileSync(cible, avant + fs.readFileSync(`racine/${f}`, 'utf8'))
}
console.log(`Boutique assemblée dans ${SITE}/boutik (pages ${PAGES.join(', ')}), en-têtes et réécritures ajoutés.`)
