import type { Prestador } from "./tipos";
import { PRESTADOR_VAZIO } from "./tipos";
import { cpfValido } from "./validators";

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
  const erros: Record<string, string> = {};
  if (!prestador.nome.trim()) erros.nome = "Informe o nome";
  if (!cpfValido(prestador.cpf)) erros.cpf = "CPF inválido";
  return { prestador, erros };
}
