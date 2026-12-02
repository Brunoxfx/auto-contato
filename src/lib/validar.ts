import type { Prestador, TipoConta, TipoPix } from "./tipos";
import { PRESTADOR_VAZIO } from "./tipos";
import { cpfValido, erroPix, normalizarPix, soDigitos } from "./validators";

const TIPOS_CONTA: TipoConta[] = ["corrente", "poupanca", "pagamento"];
const TIPOS_PIX: TipoPix[] = ["cpf", "cnpj", "email", "telefone", "aleatoria", ""];

/** Normaliza o corpo recebido e devolve os erros por campo. */
export function validarPrestador(corpo: unknown): { prestador: Prestador; erros: Record<string, string> } {
  const entrada = (corpo ?? {}) as Record<string, unknown>;
  const prestador = { ...PRESTADOR_VAZIO } as Prestador;
  for (const k of Object.keys(PRESTADOR_VAZIO) as (keyof Prestador)[]) {
    if (k === "servicos") {
      prestador.servicos = Array.isArray(entrada.servicos) ? entrada.servicos.map(String) : [];
    } else if (entrada[k] != null) {
      (prestador as unknown as Record<string, string>)[k] = String(entrada[k]);
    }
  }
  if (!TIPOS_CONTA.includes(prestador.tipo_conta)) prestador.tipo_conta = "corrente";
  if (!TIPOS_PIX.includes(prestador.pix_tipo)) prestador.pix_tipo = "";
  prestador.pix_chave = normalizarPix(prestador.pix_tipo, prestador.pix_chave);
  prestador.agencia = prestador.agencia.replace(/[^\dxX-]/g, "");
  prestador.conta = prestador.conta.replace(/[^\dxX-]/g, "");

  const erros: Record<string, string> = {};
  if (!prestador.nome.trim()) erros.nome = "Informe o nome";
  if (!cpfValido(prestador.cpf)) erros.cpf = "CPF inválido";
  const pix = erroPix(prestador.pix_tipo, prestador.pix_chave);
  if (pix) erros.pix_chave = pix;
  if (prestador.agencia && soDigitos(prestador.agencia).length < 3) erros.agencia = "Agência com 3 a 5 dígitos";
  if (prestador.conta && soDigitos(prestador.conta).length < 3) erros.conta = "Conta incompleta";
  return { prestador, erros };
}
