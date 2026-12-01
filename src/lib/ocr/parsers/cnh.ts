import {
  type Campos, dataMaisAntiga, definir, encontrarDatas, formatarNaturalidade, indiceRotulo, limparNome,
  linhasDe, melhorCpf, norm, pareceNome, valorDoRotulo, corrigirDigitos,
} from "./comum";

const ROTULOS = [
  /DOC\.? ?IDENTIDADE/, /\bCPF\b/, /NASCIMENTO/, /FILIA/, /PERMISS/, /\bACC\b/, /CAT\.? ?HAB/, /REGISTRO/,
  /VALIDADE/, /HABILITA/, /OBSERVA/, /ASSINATURA/, /LOCAL/, /NACIONALIDADE/, /CARTEIRA NACIONAL/, /\bNOME\b/,
  /REPUBLICA/, /MINISTERIO/, /DEPARTAMENTO/, /SECRETARIA/, /SENATRAN|DENATRAN/,
];

/** Carteira Nacional de Habilitação (modelos antigo, 2022 e CNH digital em PDF). */
export function parseCnh(texto: string, base: number): Campos {
  const linhas = linhasDe(texto);
  const campos: Campos = {};

  // No modelo novo os rótulos vêm numerados: "1 NOME E SOBRENOME", "2 PRIMEIRA HABILITAÇÃO"...
  const nome = valorDoRotulo(linhas, /^(\d\s*)?NOME( E SOBRENOME)?\b(?! SOCIAL)/, ROTULOS);
  if (pareceNome(nome)) definir(campos, "nome", limparNome(nome!), base);

  const cpf = melhorCpf(texto, base);
  if (cpf) definir(campos, "cpf", cpf.valor, cpf.confianca);

  // "DOC. IDENTIDADE / ÓRG. EMISSOR / UF" → "12345678 SSP SP"
  const doc = valorDoRotulo(linhas, /DOC\.? ?IDENTIDADE.*$/, ROTULOS.filter((r) => !/IDENTIDADE/.test(r.source)));
  if (doc) {
    const m = /([\dOoIl.\-xX]{5,})\s*([A-Z]{2,6})?\s*[/-]?\s*([A-Z]{2})?/.exec(doc.toUpperCase());
    if (m) definir(campos, "rg", [corrigirDigitos(m[1]).replace(/[^\dX.-]/g, ""), m[2], m[3]].filter(Boolean).join(" "), base);
  }

  // "DATA, LOCAL E UF DE NASCIMENTO" → "01/01/1990, SAO PAULO, SP"
  const iLocal = indiceRotulo(linhas, /LOCAL E UF DE NASCIMENTO|LOCAL DE NASCIMENTO/);
  if (iLocal >= 0) {
    const resto = norm(linhas[iLocal]).replace(/.*NASCIMENTO/, "").trim();
    const linha = /[A-Z]{3,}/.test(resto) ? linhas[iLocal].slice(-resto.length) : linhas[iLocal + 1] ?? "";
    const data = encontrarDatas(linha)[0];
    definir(campos, "data_nascimento", data, base);
    const local = linha.replace(/^[\s\d/.,-]+/, "");
    if (/[A-Za-z]{3,}/.test(local)) definir(campos, "naturalidade", formatarNaturalidade(local), base);
  }

  const iNasc = indiceRotulo(linhas, /DATA (DE )?NASCIMENTO/);
  const perto = iNasc >= 0 ? encontrarDatas(linhas.slice(iNasc, iNasc + 2).join(" ")) : [];
  definir(campos, "data_nascimento", perto[0] ?? dataMaisAntiga(encontrarDatas(texto)), perto[0] ? base : base * 0.7);
  return campos;
}
