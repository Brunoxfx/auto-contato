import type { ResultadoOcr, TipoDocumento } from "../tipos";
import { type Campos, cepDe, corrigirRotulos, definir, melhorCpf, norm } from "./parsers/comum";
import { parseCin, parseRg } from "./parsers/rg";
import { parseCnh } from "./parsers/cnh";
import { parseComprovante } from "./parsers/comprovante";

export function detectarTipo(texto: string): TipoDocumento {
  const t = norm(corrigirRotulos(texto));
  if (/ID[B8]RA|DATE OF BIRTH|PLACE OF BIRTH|IDENTIDADE NACIONAL|SOCIAL NAME/.test(t)) return "cin";
  if (/HABILITA[CÇ]|CARTEIRA NACIONAL DE|PERMISSAO|CAT\.? ?HAB|DETRAN|SENATRAN|DENATRAN/.test(t)) return "cnh";
  if (/REGISTRO GERAL|CARTEIRA DE IDENTIDADE|INSTITUTO DE IDENTIFICA|FILIA[CÇ]AO/.test(t)) return "rg";
  if (
    cepDe(t) &&
    /FATURA|CONTA DE|VENCIMENTO|CONSUMO|LEITURA|KWH|INSTALA[CÇ]AO|SANEAMENTO|ENERGIA|M3|REFERENCIA|SEGUNDA VIA|TOTAL A PAGAR/.test(t)
  ) return "comprovante";
  return "desconhecido";
}

const PARSERS: [Exclude<TipoDocumento, "desconhecido">, (t: string, b: number) => Campos][] = [
  ["rg", parseRg],
  ["cin", parseCin],
  ["cnh", parseCnh],
  ["comprovante", parseComprovante],
];

/** Quanto vale uma leitura: campos encontrados, com peso para os que se validam sozinhos. */
export function pontuar(campos: Campos): number {
  let p = 0;
  if (campos.nome) p += 3;
  if (campos.cpf) p += campos.cpf.confianca >= 90 ? 4 : 1;
  if (campos.data_nascimento) p += 2;
  if (campos.rg) p += 1;
  if (campos.naturalidade) p += 1;
  if (campos.cep) p += 2;
  if (campos.numero) p += 1;
  return p;
}

/**
 * Texto de OCR → tipo do documento + campos com confiança (0–100).
 * Roda todos os parsers e fica com o melhor: se o OCR não pegou o cabeçalho
 * ("REGISTRO GERAL", "HABILITAÇÃO"…), os campos ainda são aproveitados.
 */
export function interpretar(textoOcr: string, confiancaOcr = 80): ResultadoOcr & { pontos: number } {
  const texto = corrigirRotulos(textoOcr);
  const detectado = detectarTipo(texto);

  let melhor: { tipo: TipoDocumento; campos: Campos; pontos: number } = { tipo: detectado, campos: {}, pontos: 0 };
  for (const [tipo, parse] of PARSERS) {
    const campos = parse(texto, confiancaOcr);
    // O tipo detectado pelo cabeçalho ganha nos empates.
    const pontos = pontuar(campos) + (tipo === detectado ? 0.5 : 0);
    if (pontos > melhor.pontos) melhor = { tipo, campos, pontos };
  }

  if (melhor.pontos < 1) {
    // Nada reconhecível: aproveita só o que é inequívoco.
    const campos: Campos = {};
    const cpf = melhorCpf(texto, confiancaOcr);
    if (cpf && cpf.confianca >= 90) definir(campos, "cpf", cpf.valor, cpf.confianca);
    definir(campos, "cep", cepDe(texto), confiancaOcr * 0.6);
    melhor = { tipo: detectado, campos, pontos: pontuar(campos) };
  }

  return {
    tipo: detectado !== "desconhecido" ? detectado : melhor.pontos >= 3 ? melhor.tipo : "desconhecido",
    campos: melhor.campos,
    texto: textoOcr,
    pontos: Math.floor(melhor.pontos),
  };
}
