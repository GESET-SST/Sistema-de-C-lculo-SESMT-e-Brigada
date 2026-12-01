# Dimensionamento SST: SESMT, Brigada e CIPA

Calculadora web do GESET (SESI/SC) para dimensionar:

- **SESMT**, conforme a NR-04 (Portaria MTP nº 2.318/2022), Anexos I e II
- **Brigada de Incêndio**, conforme a IN 28 do CBMSC (vigente desde 24/04/2024)
- **CIPA**, conforme a NR-05 (Portaria MTP nº 422/2021), Quadro I

A lógica foi tirada das planilhas do GESET (SESMT e Brigada: Giovane Dias; CIPA: Edna Roberta Mits) e conferida com o texto das normas. O app funciona offline depois do primeiro acesso, não tem login nem servidor e não guarda nenhum dado digitado.

## Como publicar (GitHub Pages)

1. Crie o repositório `dimensionamento-sesmt-brigada` na organização `geset-sst`.
2. Suba todo o conteúdo desta pasta.
3. Vá em Settings → Pages → Branch `main` / pasta `/ (root)`.
4. O app fica em `https://geset-sst.github.io/dimensionamento-sesmt-brigada/`.

> Para abrir no seu computador é preciso um servidor local, porque os módulos JS não carregam por `file://`. Dentro da pasta, no **PowerShell**: `python -m http.server 8000`, e depois abra `http://localhost:8000`.

## Estrutura

| Arquivo | Papel |
|---|---|
| `index.html`, `css/estilo.css` | Tela (mesma identidade visual da Calculadora de Amostragem) |
| `src/app.js` | Lê os campos, chama os cálculos e mostra o relatório |
| `src/seletor-cnae.js` | Seletor de CNAE com barra de pesquisa |
| `src/relatorio.js` | Relatórios no estilo do SEIF (tela e impressão) |
| `src/sesmt.js` | Regras da NR-04: grau de risco, modalidades (individual, regionalizado, estadual) e Anexo II |
| `src/cipa.js` | Regras da NR-05: Quadro I, composição paritária, treinamento e representante nomeado |
| `src/seletor.js` | Seletor com barra de pesquisa (CNAE, ocupação e UF) |
| `src/brigada.js` | Regras da IN 28: Tabelas 1, 2 e 3, exceções, níveis de treinamento e DEA |
| `src/cnpj.js` | Validação do CNPJ e raiz (8 primeiros dígitos) |
| `src/dados/*.js` | **Tabelas** (CNAE→GR, Anexo II, Tabela 3, currículos), geradas a partir das planilhas |
| `scripts/extrair_dados.py` | Gera `src/dados/` de novo a partir das planilhas |
| `test/` | Testes automáticos (`npm test`) |

**Princípio:** as regras ficam no código e as tabelas ficam em `src/dados/`. Se a norma mudar só nos números, atualize a planilha e rode o script, sem mexer no código:

```
python scripts/extrair_dados.py Dimensionamento_SESMT.xlsx Dimensionar_Brigada.xlsx CALCULADORA_CIPA.xlsx
npm test
```

## Onde o app difere da planilha (para validar com o Giovane)

1. **Acima de 5.000 trabalhadores.** A planilha soma um grupo para qualquer sobra (`CEILING`). O app segue a nota (**) do Anexo II: um grupo a cada 4.000, e a sobra só conta se passar de 2.000. Com 5.500 trabalhadores, a planilha soma um grupo e o app não.
2. **Coerência entre colunas.** Na planilha, Engenheiro, Enfermeiro e Médico acima de 5.000 usam outra fórmula (texto com `-1`), e a linha Estadual some quando a célula tem `1*`. No app, todos usam a mesma regra e o resultado sai separado em integral e parcial.
3. **Grau de risco no regionalizado.** A planilha usa o GR da unidade sede. O app usa o **maior GR** entre as unidades atendidas, como a planilha já faz no estadual. A NR-04 (4.5.3) manda somar os trabalhadores, mas não diz qual GR usar. **Precisa de confirmação.**
4. **Divisão por nível na brigada.** Na planilha, J-4 (50% Intermediário / 50% Avançado) põe o total inteiro em Avançado, e o total passa do número de brigadistas. Já I-3 com 3 brigadistas não põe ninguém em Avançado. O app arredonda o nível mais alto para cima e nunca passa do total.
5. **M-1 (túnel).** A planilha usa a área construída. Pela IN 28, vale o comprimento do túnel, então o app pede o comprimento.
6. **DEA.** A planilha avisa acima de 1.500 pessoas. A IN 28 (Art. 34) diz "igual ou superior a 1.500" e lista as ocupações em que o DEA é obrigatório.
7. **Lista de CNAE.** A aba `Dados_CNAE` tem a lista repetida, e a segunda cópia não tem descrição. O app usa os 673 códigos únicos, sem diferença de grau de risco entre as cópias.

## CIPA: onde o app difere da planilha

1. **Grau de risco.** Na planilha, o GR é digitado à mão e pode não bater com o CNAE. No exemplo que veio nela, o CNAE 42.21-9 é GR 4, mas estava digitado 3, e o resultado saiu com menos membros. O app pega o GR direto do CNAE.
2. **Acima de 10.000 empregados.** A planilha vai até 10.000 e dá erro acima disso. O app soma o acréscimo do Quadro I: +1 (GR 1 e 2) ou +2 (GR 3 e 4) por grupo de 2.500, com fração contando como grupo. **Precisa de confirmação.**
3. **Representante nomeado.** O app diferencia os casos: SESMT atendendo (5.4.13.1) e MEI dispensado (5.4.13.2).
4. **Construção civil.** O app avisa que canteiros seguem o Anexo I da NR-05.

## O que o app faz a mais

- Agrupa as unidades por **CNPJ raiz + UF** e avisa quando o CNPJ é inválido ou a raiz é diferente.
- Considera a **atividade preponderante** (vale o maior GR, item 4.5.1).
- Aplica a regra de **ME/EPP** de GR 1 e 2, que contam metade dos trabalhadores (4.5.3.1).
- Aplica a **Nota A** (saúde com mais de 500 trabalhadores exige enfermeiro integral) para CNAE das divisões 86 e 87.
- Busca de CNAE com barra de pesquisa, agrupada por seção da CNAE. Aceita o código com ou sem pontos, a subclasse do cartão CNPJ (ex.: `4120-4/00`) ou palavras da atividade, sem precisar de acento.
- Gera um **relatório no estilo do SEIF** (SESMT, Brigada ou os dois juntos), na tela e para imprimir ou salvar em PDF.
- Filial sem CNPJ é considerada da mesma empresa da matriz, com aviso.

## Pontos em aberto

- Isenção da brigada com população **igual** ao limite da Tabela 3: o app isenta (≤), como a planilha. O Art. 7º fala em "inferior".
- F-7 e F-11 usam a população fixa para a regra das 250 pessoas, mas a nota 2 da Tabela 3 fala em "lotação".
- ME/EPP: o app arredonda a metade para cima.
- Precificação e proposta comercial ficaram fora, porque o escopo combinado é só o dimensionamento.
