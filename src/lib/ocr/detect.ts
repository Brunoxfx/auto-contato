import type { ResultadoOcr, TipoDocumento } from "../tipos";
import { type Campos, cepDe, definir, melhorCpf, norm } from "./parsers/comum";
import { parseCin, parseRg } from "./parsers/rg";
import { parseCnh } from "./parsers/cnh";
import { parseComprovante } from "./parsers/comprovante";

export function detectarTipo(texto: string): TipoDocumento {
  const t = norm(texto);
  if (/ID[B8]RA|DATE OF BIRTH|PLACE OF BIRTH|IDENTIDADE NACIONAL|SOCIAL NAME/.test(t)) return "cin";
  if (/HABILITA[CÇ]|CARTEIRA NACIONAL DE|PERMISSAO|CAT\.? ?HAB|DETRAN|SENATRAN|DENATRAN/.test(t)) return "cnh";
  if (/REGISTRO GERAL|CARTEIRA DE IDENTIDADE|INSTITUTO DE IDENTIFICA|FILIA[CÇ]AO/.test(t)) return "rg";
  if (
    cepDe(t) &&
    /FATURA|CONTA DE|VENCIMENTO|CONSUMO|LEITURA|KWH|INSTALA[CÇ]AO|SANEAMENTO|ENERGIA|M3|REFERENCIA|SEGUNDA VIA|TOTAL A PAGAR/.test(t)
  ) return "comprovante";
  return "desconhecido";
}

/** Texto de OCR → tipo do documento + campos com confiança (0–100). */
export function interpretar(texto: string, confiancaOcr = 80): ResultadoOcr {
  const tipo = detectarTipo(texto);
  let campos: Campos;
  switch (tipo) {
    case "rg": campos = parseRg(texto, confiancaOcr); break;
    case "cin": campos = parseCin(texto, confiancaOcr); break;
    case "cnh": campos = parseCnh(texto, confiancaOcr); break;
    case "comprovante": campos = parseComprovante(texto, confiancaOcr); break;
    default: {
      // Documento não reconhecido: pega o que for inequívoco.
      campos = {};
      const cpf = melhorCpf(texto, confiancaOcr);
      if (cpf && cpf.confianca >= 90) definir(campos, "cpf", cpf.valor, cpf.confianca);
      definir(campos, "cep", cepDe(texto), confiancaOcr * 0.6);
    }
  }
  return { tipo, campos, texto };
}
