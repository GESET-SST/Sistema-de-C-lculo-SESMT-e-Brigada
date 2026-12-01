"""Gera src/dados/*.js a partir das planilhas do GESET.

Uso (rodar quando a norma mudar e a planilha for atualizada):
    python scripts/extrair_dados.py Dimensionamento_SESMT.xlsx Dimensionar_Brigada.xlsx [CALCULADORA_CIPA.xlsx]
"""
import json, re, sys
from pathlib import Path
import openpyxl

SAIDA = Path(__file__).resolve().parent.parent / "src" / "dados"

def escrever(nome, comentario, dados):
    txt = f"// {comentario}\n// Gerado por scripts/extrair_dados.py. Não edite à mão.\nexport default {json.dumps(dados, ensure_ascii=False, indent=1)};\n"
    (SAIDA / nome).write_text(txt, encoding="utf-8")
    print("ok", nome)

def cnae(wb):
    ws = wb["Dados_CNAE"]
    # A aba tem a lista repetida (a 2ª cópia sem descrição). Junta pelo código.
    por_codigo = {}
    for cod, desc, gr, *_ in ws.iter_rows(min_row=2, values_only=True):
        if not cod:
            continue
        cod = str(cod).strip()
        if not re.fullmatch(r"\d{2}\.\d{2}-\d", cod):
            raise ValueError(f"CNAE fora do padrão: {cod!r}")
        item = por_codigo.setdefault(cod, {"codigo": cod, "descricao": "", "gr": int(gr)})
        if item["gr"] != int(gr):
            raise ValueError(f"CNAE {cod} com graus de risco diferentes na planilha")
        if desc and not item["descricao"]:
            item["descricao"] = str(desc).strip()
    return list(por_codigo.values())

def anexo2(wb):
    ws = wb["Matriz_Dimensionamento"]
    profs = {"Técnico Seg.": "tecnico", "Engenheiro Seg.": "engenheiro",
             "Aux/Téc Enferm.": "auxEnfermagem", "Enfermeiro": "enfermeiro", "Médico Trab.": "medico"}
    def cel(v):
        if v is None or str(v).strip() == "":
            return None
        s = str(v).strip()
        m = re.fullmatch(r"(\d+)(?:\.0)?(\**)", s)
        if not m:
            raise ValueError(f"valor inesperado na matriz: {s!r}")
        return {"qtd": int(m.group(1)), "marca": m.group(2)}
    tabela = {}
    for row in ws.iter_rows(min_row=4, max_row=23, values_only=True):
        gr, prof = int(row[0]), profs[row[1].strip()]
        faixas = [cel(v) for v in row[2:9]]   # 50-100 ... 3501-5000
        extra = cel(row[9])                    # acima de 5000, por grupo
        tabela.setdefault(str(gr), {})[prof] = {"faixas": faixas, "acimaDe5000": extra}
    return tabela

def ocupacoes(wb):
    ws = wb["Matriz_Brigada"]
    lista = []
    for r in range(107, 170):
        desc, sigla, grupo = ws.cell(r, 2).value, ws.cell(r, 3).value, ws.cell(r, 4).value
        if not sigla:
            continue
        lista.append({"sigla": sigla.strip(), "descricao": desc.strip(), "grupo": grupo.strip()})
    return lista

def tabela3(wb):
    ws = wb["Matriz_Brigada"]
    t = {}
    for r in range(31, 97):
        cod = ws.cell(r, 2).value
        if not cod:
            continue
        isen, qtd, nivel, gpf = (ws.cell(r, c).value for c in (3, 4, 5, 6))
        cod = str(cod).strip()
        nivel = re.sub(r"\s+", " ", str(nivel or "").replace("50 %", "50%")).strip()
        if cod == "M1":
            continue  # M-1 (túnel) tem regra própria por comprimento, tratada no código
        num = lambda v: int(v) if isinstance(v, (int, float)) else None
        t[cod] = {"isencao": num(isen), "gpf": num(gpf), "nivel": nivel,
                  "regra": str(qtd).strip() if not isinstance(qtd, (int, float)) else None}
    return t

def curriculos(wb):
    ws = wb["Matriz_Brigada"]
    return {
        "Básico": ws["C174"].value, "Intermediário": ws["C175"].value, "Avançado": ws["C176"].value,
        "Particular": ws["C188"].value, "notaAvancado": ws["C182"].value, "notaParticular": ws["C190"].value,
    }

def cipa_quadro1(wb):
    """Quadro I da NR-05. A planilha tem uma linha por número de empregados (1 a 10.000);
    aqui vira faixas: [{ate, efetivos:[GR1..GR4], suplentes:[GR1..GR4]}]."""
    ws = wb["QUADRO I - DIMENSIONAMENTO"]
    faixas, anterior = [], None
    for r in ws.iter_rows(min_row=4, values_only=True):
        if r[0] is None:
            continue
        n = int(r[0])
        if int(r[6]) != n:
            raise ValueError(f"linha {n}: efetivos e suplentes desalinhados")
        valores = ([int(v) for v in r[1:5]], [int(v) for v in r[7:11]])
        if valores != anterior:
            faixas.append({"de": n, "ate": n, "efetivos": valores[0], "suplentes": valores[1]})
            anterior = valores
        else:
            faixas[-1]["ate"] = n
    return faixas

if __name__ == "__main__":
    sesmt = openpyxl.load_workbook(sys.argv[1], data_only=True)
    brig = openpyxl.load_workbook(sys.argv[2], data_only=True)
    escrever("cnae.js", "CNAE → Grau de Risco (NR-04, Anexo I)", cnae(sesmt))
    escrever("nr04-anexo2.js", "NR-04, Anexo II: dimensionamento do SESMT por grau de risco", anexo2(sesmt))
    escrever("in28.js", "IN 28 CBMSC (2024): ocupações, Tabela 3 e currículos", {
        "ocupacoes": ocupacoes(brig), "tabela3": tabela3(brig), "curriculos": curriculos(brig)})
    if len(sys.argv) > 3:
        cipa = openpyxl.load_workbook(sys.argv[3], data_only=True)
        escrever("nr05-quadro1.js", "NR-05, Quadro I: dimensionamento da CIPA (faixas de empregados)", cipa_quadro1(cipa))
