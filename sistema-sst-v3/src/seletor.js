// Seletor com barra de pesquisa, agrupado (usado para CNAE, ocupação da brigada e UF).
//
// criarSeletor(elemento, {
//   pesquisar: (texto) => [{ valor, rotulo, detalhe?, selo?, grupo? }],  // lista filtrada
//   resolver: (texto) => item | null,      // Enter: item exato digitado (opcional)
//   placeholder, dicaBusca, aoMudar(item)
// }) -> { valor, item, definir(valor), limpar() }

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LIMITE = 150; // itens desenhados de uma vez, para o celular não travar

export function criarSeletor(raiz, opcoes) {
  const { pesquisar, resolver = () => null, placeholder = "Selecione", dicaBusca = "Pesquisar", aoMudar = () => {} } = opcoes;
  raiz.classList.add("seletor");
  raiz.innerHTML = `
    <button type="button" class="seletor-botao" aria-haspopup="listbox" aria-expanded="false">
      <span class="seletor-texto">${esc(placeholder)}</span><span class="seletor-seta">▾</span>
    </button>
    <div class="seletor-painel" hidden>
      <input type="search" class="seletor-busca" placeholder="${esc(dicaBusca)}" autocomplete="off">
      <div class="seletor-lista" role="listbox"></div>
      <div class="seletor-rodape"></div>
    </div>`;
  const botao = raiz.querySelector(".seletor-botao");
  const texto = raiz.querySelector(".seletor-texto");
  const painel = raiz.querySelector(".seletor-painel");
  const busca = raiz.querySelector(".seletor-busca");
  const lista = raiz.querySelector(".seletor-lista");
  const rodape = raiz.querySelector(".seletor-rodape");
  let atual = null;
  let mostrados = [];

  function desenhar() {
    const achados = pesquisar(busca.value);
    mostrados = achados.slice(0, LIMITE);
    if (!achados.length) {
      lista.innerHTML = `<p class="seletor-vazio">Nada encontrado. Tente outra palavra ou só os números.</p>`;
      rodape.textContent = "";
      return;
    }
    let html = "";
    let grupo;
    mostrados.forEach((it, i) => {
      if (it.grupo !== undefined && it.grupo !== grupo) {
        html += `<div class="seletor-grupo">${esc(it.grupo)}</div>`;
        grupo = it.grupo;
      }
      html += `<button type="button" role="option" class="seletor-item${it.valor === atual?.valor ? " atual" : ""}" data-i="${i}">
        <b>${esc(it.rotulo)}</b><span>${esc(it.detalhe ?? "")}</span>${it.selo ? `<em>${esc(it.selo)}</em>` : "<em></em>"}</button>`;
    });
    lista.innerHTML = html;
    rodape.textContent = achados.length > LIMITE
      ? `Mostrando ${LIMITE} de ${achados.length}. Digite mais para filtrar.`
      : `${achados.length} ${achados.length > 1 ? "opções" : "opção"}`;
  }

  const abrir = () => { painel.hidden = false; botao.setAttribute("aria-expanded", "true"); busca.value = ""; desenhar(); busca.focus(); };
  const fechar = () => { painel.hidden = true; botao.setAttribute("aria-expanded", "false"); };

  function escolher(item, avisar = true) {
    atual = item ?? null;
    texto.innerHTML = atual ? `<b>${esc(atual.rotulo)}</b> ${esc(atual.detalhe ?? "")}` : esc(placeholder);
    raiz.classList.toggle("preenchido", Boolean(atual));
    raiz.classList.remove("faltando");
    if (avisar) aoMudar(atual);
  }

  botao.addEventListener("click", () => (painel.hidden ? abrir() : fechar()));
  busca.addEventListener("input", desenhar);
  busca.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { fechar(); botao.focus(); }
    if (e.key === "Enter") {
      e.preventDefault();
      const achados = pesquisar(busca.value);
      const item = resolver(busca.value) ?? (achados.length === 1 ? achados[0] : null);
      if (item) { escolher(item); fechar(); botao.focus(); }
    }
  });
  lista.addEventListener("click", (e) => {
    const b = e.target.closest(".seletor-item");
    if (!b) return;
    escolher(mostrados[Number(b.dataset.i)]);
    fechar();
    botao.focus();
  });
  document.addEventListener("click", (e) => { if (!raiz.contains(e.target)) fechar(); });

  return {
    get valor() { return atual?.valor ?? ""; },
    get item() { return atual; },
    definir(valor) { escolher(pesquisar("").find((it) => it.valor === valor) ?? resolver(valor) ?? null); },
    limpar() { escolher(null); },
    marcarFaltando() { raiz.classList.add("faltando"); },
  };
}
