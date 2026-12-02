import {
  type Campos, dataSemRotulo, definir, encontrarDatas, formatarNaturalidade, indiceRotulo, limparNome,
  linhasDe, melhorCpf, norm, pareceNome, valorDoRotulo, corrigirDigitos,
} from "./comum";

const ROTULOS = [
  /\bNOME\b/, /FILIA/, /NATURALIDADE/, /NASCIMENTO/, /REGISTRO GERAL/, /EXPEDI/, /DOC\.? ?ORIGEM/,
  /\bCPF\b/, /ASSINATURA/, /CARTEIRA DE IDENTIDADE/, /SECRETARIA/, /REPUBLICA/, /\bSEXO\b/, /NACIONALIDADE/,
];

/** RG antigo (modelo estadual, "REGISTRO GERAL"). */
export function parseRg(texto: string, base: number): Campos {
  const linhas = linhasDe(texto);
  const campos: Campos = {};

  const nome = valorDoRotulo(linhas, /^NOME\b(?! SOCIAL)/, ROTULOS);
  if (pareceNome(nome)) definir(campos, "nome", limparNome(nome!), base);

  // Número do RG só perto do rótulo; sem rótulo, qualquer sequência de dígitos viraria "RG".
  const iRg = indiceRotulo(linhas, /REGISTRO GERAL|\bR\.?G\.?\b/);
  if (iRg >= 0) {
    const trechoRg = linhas.slice(iRg, iRg + 2).join(" ").replace(/\d{2}\s?[/.-]\s?\d{2}\s?[/.-]\s?\d{4}/g, "");
    const rg = /(\d{1,2}[.\s]?\d{3}[.\s]?\d{3}\s?-?\s?[\dxX])(?!\d)/.exec(corrigirDigitos(trechoRg));
    if (rg) definir(campos, "rg", rg[1].replace(/\s/g, ""), base);
  }

  const iNat = indiceRotulo(linhas, /NATURALIDADE/);
  if (iNat >= 0) {
    // Naturalidade e data de nascimento costumam dividir a mesma linha de rótulos.
    const mesma = norm(linhas[iNat]).replace(/.*NATURALIDADE/, "").replace(/DATA DE NASCIMENTO/, "").trim();
    const bruto = /[A-Z]{3,}/.test(mesma) ? linhas[iNat].slice(-mesma.length) : linhas[iNat + 1];
    if (bruto) definir(campos, "naturalidade", formatarNaturalidade(bruto), base);
  }

  const iNasc = indiceRotulo(linhas, /NASCIMENTO/);
  const perto = iNasc >= 0 ? encontrarDatas(linhas.slice(iNasc, iNasc + 2).join(" ")) : [];
  definir(campos, "data_nascimento", perto[0] ?? dataSemRotulo(texto, base), perto[0] ? base : base * 0.7);

  const cpf = melhorCpf(texto, base);
  if (cpf) definir(campos, "cpf", cpf.valor, cpf.confianca);
  return campos;
}

/** Zona de leitura mecânica (MRZ) da CIN: IDBRA..., AAMMDD..., SOBRENOME<<NOMES */
export function lerMrz(texto: string): { nome?: string; nascimento?: string } {
  const linhas = linhasDe(texto).map((l) => l.replace(/\s/g, "").toUpperCase()).filter((l) => /<{2,}/.test(l) || /^ID[B8]RA/.test(l));
  const r: { nome?: string; nascimento?: string } = {};
  const iId = linhas.findIndex((l) => /^ID[B8]RA/.test(l));
  if (iId >= 0 && linhas[iId + 1]) {
    const m = /^([\dO]{6})/.exec(linhas[iId + 1]);
    if (m) {
      const d = m[1].replace(/O/g, "0");
      const aa = Number(d.slice(0, 2));
      const ano = aa > new Date().getFullYear() % 100 ? 1900 + aa : 2000 + aa;
      r.nascimento = `${d.slice(4, 6)}/${d.slice(2, 4)}/${ano}`;
    }
  }
  const linhaNome = linhas.find((l) => /^[A-Z]+(<[A-Z]+)*<<[A-Z]+(<[A-Z]+)*<*$/.test(l));
  if (linhaNome) {
    const [sobrenome, nomes] = linhaNome.split("<<");
    r.nome = limparNome(`${nomes.replace(/</g, " ")} ${sobrenome.replace(/</g, " ")}`);
  }
  return r;
}

const ROTULOS_CIN = [
  /NOME SOCIAL/, /SOCIAL NAME/, /\bSEXO\b/, /NACIONALIDADE/, /NATIONALITY/, /DATA DE NASCIMENTO/, /DATE OF BIRTH/,
  /NATURALIDADE/, /PLACE OF BIRTH/, /FILIA/, /VALIDADE/, /EXPIRY/, /REGISTRO GERAL/, /\bCPF\b/, /PERSONAL NUMBER/,
  /ORGAO/, /\bNOME\b/, /\bNAME\b/, /SURNAME/, /GIVEN NAMES/,
];

/** Carteira de Identidade Nacional (CIN, RG novo, número = CPF). */
export function parseCin(texto: string, base: number): Campos {
  const linhas = linhasDe(texto);
  const campos: Campos = {};
  const mrz = lerMrz(texto);

  const nome = valorDoRotulo(linhas, /^NOME\b(?! SOCIAL)(\s*\/\s*NAME)?|^NOME\s*\/\s*SURNAME/, ROTULOS_CIN);
  if (pareceNome(nome)) definir(campos, "nome", limparNome(nome!), base);
  else if (mrz.nome) definir(campos, "nome", mrz.nome, base * 0.9);

  const cpf = melhorCpf(texto, base);
  if (cpf) definir(campos, "cpf", cpf.valor, cpf.confianca);

  const iNasc = indiceRotulo(linhas, /DATA DE NASCIMENTO|DATE OF BIRTH/);
  const perto = iNasc >= 0 ? encontrarDatas(linhas.slice(iNasc, iNasc + 2).join(" ")) : [];
  const nascimento = perto[0] ?? mrz.nascimento ?? dataSemRotulo(texto, base);
  definir(campos, "data_nascimento", nascimento, perto[0] || mrz.nascimento ? base : base * 0.7);

  const nat = valorDoRotulo(linhas, /NATURALIDADE(\s*\/\s*PLACE OF BIRTH)?|PLACE OF BIRTH/, ROTULOS_CIN);
  if (nat) definir(campos, "naturalidade", formatarNaturalidade(nat), base);

  const rg = valorDoRotulo(linhas, /REGISTRO GERAL/, ROTULOS_CIN);
  if (rg && /\d{5,}/.test(rg)) definir(campos, "rg", rg.replace(/[^\dXx.-]/g, ""), base);
  return campos;
}
