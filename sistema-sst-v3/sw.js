// Guarda os arquivos do app para funcionar sem internet. Nenhum dado digitado é guardado.
const VERSAO = "dimensionamento-v4";
const ARQUIVOS = [
  "./", "index.html", "css/estilo.css", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "src/app.js", "src/seletor.js", "src/seletor-cnae.js", "src/relatorio.js", "src/cipa.js", "src/sesmt.js", "src/brigada.js", "src/cnpj.js",
  "src/dados/cnae.js", "src/dados/nr04-anexo2.js", "src/dados/in28.js", "src/dados/nr05-quadro1.js",
];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Rede primeiro (pega atualização), cache se estiver offline.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => {
    const copia = r.clone();
    caches.open(VERSAO).then((c) => c.put(e.request, copia));
    return r;
  }).catch(() => caches.match(e.request)));
});
