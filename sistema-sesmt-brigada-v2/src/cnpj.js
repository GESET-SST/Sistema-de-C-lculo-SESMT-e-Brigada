// CNPJ: limpeza, raiz e validação dos dígitos verificadores.

export function soDigitos(cnpj) {
  return String(cnpj ?? "").replace(/\D/g, "");
}

// Raiz = os 8 primeiros dígitos (o que vem antes da barra). Mesma raiz = mesma empresa.
export function raiz(cnpj) {
  const d = soDigitos(cnpj);
  return d.length >= 8 ? d.slice(0, 8) : "";
}

export function formatar(cnpj) {
  const d = soDigitos(cnpj);
  if (d.length !== 14) return String(cnpj ?? "");
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

function digito(base) {
  const pesos = base.length === 12
    ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const soma = [...base].reduce((s, n, i) => s + Number(n) * pesos[i], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function valido(cnpj) {
  const d = soDigitos(cnpj);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const d1 = digito(d.slice(0, 12));
  const d2 = digito(d.slice(0, 12) + d1);
  return d.endsWith(`${d1}${d2}`);
}
