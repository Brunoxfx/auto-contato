import { capitalizarNome, cpfValido, dataValida, mascaraCep, mascaraCpf, soDigitos } from "../../validators";
import type { CampoOcr, ResultadoOcr } from "../../tipos";

export type Campos = ResultadoOcr["campos"];

/** Remove acentos e passa para maiúsculas, para comparar rótulos com texto de OCR. */
export const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

export const linhasDe = (texto: string) =>
  texto
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

/** Troca letras que o OCR confunde com números, só dentro de trechos numéricos. */
export const corrigirDigitos = (s: string) =>
  s.replace(/[OoQD]/g, "0").replace(/[Il|!]/g, "1").replace(/[S$]/g, "5").replace(/B/g, "8").replace(/Z/g, "2");

const RE_CPF = /(?<![\d])[\dOoIlSB]{3}[.,\s]?[\dOoIlSB]{3}[.,\s]?[\dOoIlSB]{3}\s?[-–.]?\s?[\dOoIlSB]{2}(?![\d])/g;

export function encontrarCpfs(texto: string): string[] {
  const achados: string[] = [];
  for (const m of texto.matchAll(RE_CPF)) {
    const d = soDigitos(corrigirDigitos(m[0]));
    if (d.length === 11) achados.push(d);
  }
  return achados;
}

/**
 * Só aceita CPF com dígito verificador válido: um número de 11 dígitos lido errado
 * pelo OCR é praticamente sempre inválido, então nunca é preenchido "no chute".
 */
export function melhorCpf(texto: string, base: number) {
  const valido = encontrarCpfs(texto).find(cpfValido);
  return valido ? { valor: mascaraCpf(valido), confianca: Math.max(base, 95) } : undefined;
}

/**
 * Data de nascimento sem rótulo por perto: a mais antiga do texto, mas só quando a
 * leitura é boa. Em foto ruim isso pegaria uma data qualquer.
 */
export const dataSemRotulo = (texto: string, base: number) =>
  base >= 75 ? dataMaisAntiga(encontrarDatas(texto)) : undefined;

export function encontrarDatas(texto: string): string[] {
  const datas: string[] = [];
  for (const m of texto.matchAll(/(\d{2})\s?[/.-]\s?(\d{2})\s?[/.-]\s?(\d{4})/g)) {
    const d = `${m[1]}/${m[2]}/${m[3]}`;
    if (dataValida(d)) datas.push(d);
  }
  return datas;
}

const paraTempo = (d: string) => {
  const [dd, mm, aa] = d.split("/").map(Number);
  return new Date(aa, mm - 1, dd).getTime();
};

/** A data de nascimento costuma ser a mais antiga do documento (expedição e validade são posteriores). */
export const dataMaisAntiga = (datas: string[]) =>
  datas.length ? [...datas].sort((a, b) => paraTempo(a) - paraTempo(b))[0] : undefined;

/** Índice da primeira linha que contém o rótulo (comparação sem acento). */
export function indiceRotulo(linhas: string[], rotulo: RegExp, desde = 0): number {
  for (let i = desde; i < linhas.length; i++) if (rotulo.test(norm(linhas[i]))) return i;
  return -1;
}

/**
 * Valor de um rótulo: o que vem depois dele na mesma linha (se tiver letras/dígitos),
 * senão a próxima linha que não seja outro rótulo.
 */
export function valorDoRotulo(linhas: string[], rotulo: RegExp, outrosRotulos: RegExp[] = []): string | undefined {
  const i = indiceRotulo(linhas, rotulo);
  if (i < 0) return undefined;
  const mesmaLinha = norm(linhas[i]).replace(rotulo, "").replace(/^[\s:/.\-|]+/, "");
  if (/[A-Z0-9]{2,}/.test(mesmaLinha) && !outrosRotulos.some((r) => r.test(mesmaLinha))) {
    // Recupera o trecho original (com acentos) correspondente ao final da linha.
    return linhas[i].slice(linhas[i].length - mesmaLinha.length).trim();
  }
  for (let j = i + 1; j < Math.min(i + 4, linhas.length); j++) {
    const n = norm(linhas[j]);
    if (outrosRotulos.some((r) => r.test(n))) continue;
    if ((n.match(/[A-Z0-9]/g) ?? []).length < 3) continue; // linha de sujeira ("|", "— .")
    return linhas[j];
  }
  return undefined;
}

const PALAVRAS_DE_ROTULO =
  /\b(NOME|FILIACAO|NATURALIDADE|NASCIMENTO|REGISTRO|GERAL|IDENTIDADE|CARTEIRA|HABILITACAO|EXPEDICAO|VALIDADE|ASSINATURA|REPUBLICA|FEDERATIVA|BRASIL|ESTADO|SECRETARIA|CPF|DATA)\b/;

/**
 * Linha que parece um nome de pessoa: 2+ palavras de letras, tolerando sujeira
 * de OCR nas pontas ("| CARLOS ALBERTO MENDES .", "CARLOS ALBERTO MENDES 1").
 */
export function pareceNome(s: string | undefined): boolean {
  if (!s) return false;
  const limpo = s.replace(/[^A-Za-zÀ-ÿ' ]/g, " ").replace(/\s+/g, " ").trim();
  const palavras = limpo.split(" ").filter((p) => p.length >= 2);
  const letras = (s.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  const visiveis = s.replace(/\s/g, "").length || 1;
  return palavras.length >= 2 && letras >= 5 && letras / visiveis >= 0.8 && !PALAVRAS_DE_ROTULO.test(norm(limpo));
}

/**
 * Conserta erros de OCR comuns nos rótulos dos documentos antes de procurar os campos:
 * "NOVE"/"N0ME" → NOME, "DATADE" → DATA DE, "NATURAL1DADE" → NATURALIDADE…
 * Só mexe em palavras de rótulo (maiúsculas), não nos valores.
 */
export function corrigirRotulos(texto: string): string {
  return texto
    .replace(/\bN[O0Q][MNV][EF]\b/g, "NOME")
    .replace(/\bDATA\s?D[EF]\b/g, "DATA DE")
    .replace(/\bDATA\s?NASC/g, "DATA NASC")
    .replace(/NATURAL[I1l|]DADE/g, "NATURALIDADE")
    .replace(/NASC[I1l|]MENT[O0]/g, "NASCIMENTO")
    .replace(/REG[I1l|]STR[O0]\s?GERA[L1I]/g, "REGISTRO GERAL")
    .replace(/[I1l|]DENT[I1l|]DADE/g, "IDENTIDADE")
    .replace(/HAB[I1l|]L[I1l|]TA/g, "HABILITA")
    .replace(/F[I1l|]L[I1l|]A[CÇ][AÃ]O/g, "FILIAÇÃO")
    .replace(/EXPED[I1l|][CÇ][AÃ]O/g, "EXPEDIÇÃO")
    .replace(/\bC\s?P\s?F\b/g, "CPF");
}

export function limparNome(s: string): string {
  const palavras = s.replace(/[^A-Za-zÀ-ÿ' ]/g, " ").replace(/\s+/g, " ").trim().split(" ");
  // Letras soltas nas pontas são sujeira do OCR ("I CARLOS MENDES L").
  while (palavras.length > 2 && palavras[0].length === 1) palavras.shift();
  while (palavras.length > 2 && palavras[palavras.length - 1].length === 1) palavras.pop();
  return capitalizarNome(palavras.join(" "));
}

/** Descarta "naturalidades" que na verdade são rótulos lidos no lugar do valor. */
export const naturalidadeValida = (s: string | undefined) =>
  !!s && /[A-Za-z]{3,}/.test(s) && !/NASCIMENTO|DATA|EXPEDI|FILIA|ORIGEM|NOME|CPF/.test(norm(s));

const UFS = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO";

/** "SAO PAULO - SP 01/01/1990" → "Sao Paulo/SP" */
export function formatarNaturalidade(s: string): string {
  const semData = s.replace(/\d{2}\s?[/.-]\s?\d{2}\s?[/.-]\s?\d{4}/g, " ").replace(/[^A-Za-zÀ-ÿ' ,/-]/g, " ");
  const m = new RegExp(`^(.*?)[\\s,/-]+(${UFS})\\b`, "i").exec(semData.trim());
  if (m && m[1].trim()) return `${capitalizarNome(m[1].replace(/[,/-]+$/, "").trim())}/${m[2].toUpperCase()}`;
  return capitalizarNome(semData.replace(/[,/-]+/g, " ").trim());
}

export const RE_CEP = /(?<!\d)(\d{5})\s?[-.]?\s?(\d{3})(?!\d)/;

export function cepDe(s: string) {
  const m = RE_CEP.exec(s);
  return m ? mascaraCep(m[1] + m[2]) : undefined;
}

export function definir(campos: Campos, campo: CampoOcr, valor: string | undefined, confianca: number) {
  if (campo === "naturalidade" && !naturalidadeValida(valor)) return;
  if (valor && valor.trim() && !campos[campo]) campos[campo] = { valor: valor.trim(), confianca: Math.round(confianca) };
}
