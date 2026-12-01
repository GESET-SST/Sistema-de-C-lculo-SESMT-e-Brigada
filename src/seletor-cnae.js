// Seletor de CNAE com barra de pesquisa, agrupado por seção (igual à lista de ocupações da brigada).
// Uso: const s = criarSeletorCnae(elemento, { aoMudar }); s.valor -> código ou ""

import { pesquisarCnae, buscarCnae, secaoDoCnae, SECOES_CNAE } from "./sesmt.js";

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const LIMITE = 150; // itens mostrados de uma vez, para o celular não travar

export function criarSeletorCnae(raiz, { aoMudar = () => {}, placeholder = "Selecione o CNAE" } = {}) {
  raiz.classList.add("seletor");
  raiz.innerHTML = `
    <button type="button" class="seletor-botao" aria-haspopup="listbox" aria-expanded="false">
      <span class="seletor-texto">${esc(placeholder)}</span><span class="seletor-seta">▾</span>
    </button>
    <div class="seletor-painel" hidden>
      <input type="search" class="seletor-busca" placeholder="Pesquisar por código (com ou sem ponto) ou atividade" autocomplete="off" inputmode="search">
      <div class="seletor-lista" role="listbox"></div>
      <div class="seletor-rodape"></div>
    </div>`;
  const botao = raiz.querySelector(".seletor-botao");
  const texto = raiz.querySelector(".seletor-texto");
  const painel = raiz.querySelector(".seletor-painel");
  const busca = raiz.querySelector(".seletor-busca");
  const lista = raiz.querySelector(".seletor-lista");
  const rodape = raiz.querySelector(".seletor-rodape");
  let valor = "";

  function desenhar() {
    const achados = pesquisarCnae(busca.value);
    const mostrados = achados.slice(0, LIMITE);
    if (!achados.length) {
      lista.innerHTML = `<p class="seletor-vazio">Nenhum CNAE encontrado. Confira os números ou pesquise pelo nome da atividade.</p>`;
      rodape.textContent = "";
      return;
    }
    let html = "";
    let secaoAtual = null;
    for (const c of mostrados) {
      const s = secaoDoCnae(c.codigo);
      if (s !== secaoAtual) {
        html += `<div class="seletor-grupo">${s ? `${s.letra} · ${esc(s.nome)}` : "Outros"}</div>`;
        secaoAtual = s;
      }
      html += `<button type="button" role="option" class="seletor-item${c.codigo === valor ? " atual" : ""}" data-codigo="${c.codigo}">
        <b>${c.codigo}</b><span>${esc(c.descricao)}</span><em>GR ${c.gr}</em></button>`;
    }
    lista.innerHTML = html;
    rodape.textContent = achados.length > LIMITE
      ? `Mostrando ${LIMITE} de ${achados.length}. Digite mais para filtrar.`
      : `${achados.length} CNAE${achados.length > 1 ? "s" : ""}`;
  }

  function abrir() {
    painel.hidden = false;
    botao.setAttribute("aria-expanded", "true");
    busca.value = "";
    desenhar();
    busca.focus();
  }
  function fechar() {
    painel.hidden = true;
    botao.setAttribute("aria-expanded", "false");
  }
  function definir(codigo) {
    const c = codigo ? buscarCnae(codigo) : null;
    valor = c?.codigo ?? "";
    texto.innerHTML = c ? `<b>${c.codigo}</b> ${esc(c.descricao)}` : esc(placeholder);
    raiz.classList.toggle("preenchido", Boolean(c));
    aoMudar(c);
  }

  botao.addEventListener("click", () => (painel.hidden ? abrir() : fechar()));
  busca.addEventListener("input", desenhar);
  busca.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { fechar(); botao.focus(); }
    if (e.key === "Enter") {
      e.preventDefault();
      // Enter escolhe o CNAE exato digitado, ou o único resultado da pesquisa
      const exato = buscarCnae(busca.value);
      const achados = pesquisarCnae(busca.value);
      const escolhido = exato ?? (achados.length === 1 ? achados[0] : null);
      if (escolhido) { definir(escolhido.codigo); fechar(); botao.focus(); }
    }
  });
  lista.addEventListener("click", (e) => {
    const item = e.target.closest(".seletor-item");
    if (!item) return;
    definir(item.dataset.codigo);
    fechar();
    botao.focus();
  });
  document.addEventListener("click", (e) => { if (!raiz.contains(e.target)) fechar(); });

  return {
    get valor() { return valor; },
    definir,
    limpar: () => definir(""),
  };
}

export { SECOES_CNAE };
