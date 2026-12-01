import { type Campos, cepDe, definir, linhasDe, norm, RE_CEP } from "./comum";

const RE_LOGRADOURO =
  /\b(RUA|R\.|AV\.?|AVENIDA|TRAVESSA|TV\.?|ALAMEDA|AL\.|ESTRADA|ESTR\.|PRACA|PCA\.?|RODOVIA|ROD\.|VIELA|LARGO|VILA)\s/;

/**
 * Comprovante de residência (luz, água, gás, telefone, banco).
 * Extrai CEP, número e complemento; o resto do endereço vem do ViaCEP.
 * Ignora o endereço da empresa emissora (linhas próximas de "CNPJ").
 */
export function parseComprovante(texto: string, base: number): Campos {
  const linhas = linhasDe(texto);
  const campos: Campos = {};

  const pertoDeCnpj = (i: number) =>
    linhas.slice(Math.max(0, i - 2), i + 3).some((l) => /CNPJ|INSCRI[CÇ][AÃ]O ESTADUAL/i.test(norm(l)));

  const candidatos = linhas
    .map((l, i) => ({ l, i, cep: cepDe(l) }))
    .filter((c) => c.cep && /CEP|^\D*\d{5}-?\d{3}/i.test(norm(c.l)) && !/CNPJ|CPF/.test(norm(c.l)));

  const escolhido = candidatos.find((c) => !pertoDeCnpj(c.i)) ?? candidatos[0];
  if (!escolhido) return campos;
  definir(campos, "cep", escolhido.cep, base);

  // Linha do logradouro: a própria linha do CEP ou até 3 linhas acima.
  for (let j = escolhido.i; j >= Math.max(0, escolhido.i - 3); j--) {
    const n = norm(linhas[j]).replace(RE_CEP, " ");
    if (!RE_LOGRADOURO.test(n)) continue;
    const num = /,\s*(?:N[º°O.]?\s*)?(\d{1,5}[A-Z]?)\b|\s(?:N[º°O.]\s*)(\d{1,5}[A-Z]?)\b|\s(\d{1,5})(?=\s*(?:-|,|AP|APTO|BL|CASA|FUNDOS|$))/.exec(n);
    if (num) definir(campos, "numero", num[1] ?? num[2] ?? num[3], base);
    const comp = /\b((?:APTO?|APARTAMENTO|AP\.|BLOCO|BL\.?|CASA|FUNDOS|SALA|LOJA|CJ|CONJ(?:UNTO)?)\.?\s*[\w-]*(?:\s+(?:BLOCO|BL\.?|TORRE)\s*[\w-]+)?)/.exec(n);
    if (comp) definir(campos, "complemento", comp[1].replace(/\s+/g, " ").trim(), base * 0.8);
    break;
  }
  return campos;
}
