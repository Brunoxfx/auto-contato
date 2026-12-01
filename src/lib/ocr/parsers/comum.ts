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

/** CPF com dígito verificador válido tem prioridade; senão o primeiro candidato com baixa confiança. */
export function melhorCpf(texto: string, base: number) {
  const cands = encontrarCpfs(texto);
  const valido = cands.find(cpfValido);
  if (valido) return { valor: mascaraCpf(valido), confianca: Math.max(base, 95) };
  if (cands[0]) return { valor: mascaraCpf(cands[0]), confianca: Math.min(base, 40) };
  return undefined;
}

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
  for (let j = i + 1; j < Math.min(i + 3, linhas.length); j++) {
    const n = norm(linhas[j]);
    if (outrosRotulos.some((r) => r.test(n))) continue;
    return linhas[j];
  }
  return undefined;
}

/** Linha que parece um nome de pessoa: só letras, 2+ palavras. */
export const pareceNome = (s: string | undefined) =>
  !!s && /^[A-ZÀ-Ü' ]{5,}$/i.test(s.trim()) && s.trim().split(/\s+/).length >= 2 && !/\d/.test(s);

export function limparNome(s: string): string {
  return capitalizarNome(s.replace(/[^A-Za-zÀ-ÿ' ]/g, " ").replace(/\s+/g, " ").trim());
}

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
  if (valor && valor.trim() && !campos[campo]) campos[campo] = { valor: valor.trim(), confianca: Math.round(confianca) };
}
