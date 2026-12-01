import { NextRequest } from "next/server";
import { buscarPorCpf, criarPrestador, listarPrestadores } from "@/lib/db";
import { validarPrestador } from "@/lib/validar";

export async function GET(req: NextRequest) {
  const cpf = req.nextUrl.searchParams.get("cpf");
  if (cpf) return Response.json(buscarPorCpf(cpf));
  return Response.json(listarPrestadores(req.nextUrl.searchParams.get("q") ?? ""));
}

export async function POST(req: Request) {
  const { prestador, erros } = validarPrestador(await req.json());
  if (Object.keys(erros).length) return Response.json({ erros }, { status: 422 });
  const existente = buscarPorCpf(prestador.cpf);
  if (existente) return Response.json({ erros: { cpf: "CPF já cadastrado" }, existente }, { status: 409 });
  return Response.json(criarPrestador(prestador), { status: 201 });
}
