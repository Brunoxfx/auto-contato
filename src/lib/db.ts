import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Funcao, Prestador } from "./tipos";
import { soDigitos } from "./validators";

const ARQUIVO = path.join(process.cwd(), "data", "app.db");

const FUNCOES_INICIAIS: [string, string[]][] = [
  ["Pedreiro", ["Execução de alvenaria, reboco e contrapiso", "Assentamento de blocos, tijolos e revestimentos"]],
  ["Servente", ["Apoio geral à obra: transporte de materiais, preparo de massa e limpeza"]],
  ["Eletricista", ["Instalação e manutenção de infraestrutura elétrica, quadros, tomadas e iluminação"]],
  ["Encanador", ["Instalação e manutenção de redes hidráulicas, esgoto e louças sanitárias"]],
  ["Pintor", ["Preparação de superfícies, massa corrida, textura e pintura"]],
  ["Carpinteiro", ["Montagem de formas, escoramentos e estruturas de madeira"]],
  ["Armador", ["Corte, dobra e montagem de armaduras de aço"]],
  ["Gesseiro", ["Instalação de forros, sancas e paredes de gesso/drywall"]],
  ["Azulejista", ["Assentamento de pisos, azulejos e porcelanatos, incluindo rejunte"]],
  ["Mestre de obras", ["Coordenação das equipes e acompanhamento da execução da obra"]],
];

let db: DatabaseSync | undefined;

function conexao(): DatabaseSync {
  if (db) return db;
  fs.mkdirSync(path.dirname(ARQUIVO), { recursive: true });
  db = new DatabaseSync(ARQUIVO);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS funcoes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
      servicos TEXT NOT NULL DEFAULT '[]'
    );
    CREATE TABLE IF NOT EXISTS prestadores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      cpf TEXT NOT NULL UNIQUE,
      rg TEXT NOT NULL DEFAULT '',
      data_nascimento TEXT NOT NULL DEFAULT '',
      naturalidade TEXT NOT NULL DEFAULT '',
      cep TEXT NOT NULL DEFAULT '',
      logradouro TEXT NOT NULL DEFAULT '',
      numero TEXT NOT NULL DEFAULT '',
      complemento TEXT NOT NULL DEFAULT '',
      bairro TEXT NOT NULL DEFAULT '',
      cidade TEXT NOT NULL DEFAULT '',
      uf TEXT NOT NULL DEFAULT '',
      funcao TEXT NOT NULL DEFAULT '',
      servicos TEXT NOT NULL DEFAULT '[]',
      criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      atualizado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
  `);
  // Migração: colunas de dados bancários (bancos criados antes desta versão).
  const existentes = new Set((db.prepare("PRAGMA table_info(prestadores)").all() as { name: string }[]).map((c) => c.name));
  const novas: [string, string][] = [
    ["banco", "''"], ["agencia", "''"], ["conta", "''"], ["tipo_conta", "'corrente'"], ["pix_tipo", "'cpf'"], ["pix_chave", "''"],
  ];
  for (const [col, padrao] of novas) {
    if (!existentes.has(col)) db.exec(`ALTER TABLE prestadores ADD COLUMN ${col} TEXT NOT NULL DEFAULT ${padrao}`);
  }

  const { n } = db.prepare("SELECT COUNT(*) AS n FROM funcoes").get() as { n: number };
  if (n === 0) {
    const ins = db.prepare("INSERT INTO funcoes (nome, servicos) VALUES (?, ?)");
    for (const [nome, servicos] of FUNCOES_INICIAIS) ins.run(nome, JSON.stringify(servicos));
  }
  return db;
}

type Linha = Record<string, unknown>;

const paraPrestador = (l: Linha): Prestador => ({ ...(l as unknown as Prestador), servicos: JSON.parse(String(l.servicos)) });
const paraFuncao = (l: Linha): Funcao => ({ ...(l as unknown as Funcao), servicos: JSON.parse(String(l.servicos)) });

const COLUNAS = [
  "nome", "cpf", "rg", "data_nascimento", "naturalidade", "cep", "logradouro",
  "numero", "complemento", "bairro", "cidade", "uf", "funcao", "servicos",
  "banco", "agencia", "conta", "tipo_conta", "pix_tipo", "pix_chave",
] as const;

function valores(p: Prestador) {
  return COLUNAS.map((c) => {
    if (c === "servicos") return JSON.stringify(p.servicos.filter((s) => s.trim()));
    if (c === "cpf" || c === "cep") return soDigitos(p[c]);
    return String(p[c] ?? "").trim();
  });
}

export function listarPrestadores(busca = ""): Prestador[] {
  const termo = busca.trim();
  const digitos = soDigitos(termo);
  const linhas = termo
    ? conexao()
        .prepare(
          `SELECT * FROM prestadores WHERE nome LIKE ? ${digitos ? "OR cpf LIKE ?" : ""} ORDER BY atualizado_em DESC`,
        )
        .all(...[`%${termo}%`, ...(digitos ? [`%${digitos}%`] : [])])
    : conexao().prepare("SELECT * FROM prestadores ORDER BY atualizado_em DESC").all();
  return (linhas as Linha[]).map(paraPrestador);
}

export function buscarPrestador(id: number): Prestador | null {
  const l = conexao().prepare("SELECT * FROM prestadores WHERE id = ?").get(id) as Linha | undefined;
  return l ? paraPrestador(l) : null;
}

export function buscarPorCpf(cpf: string): Prestador | null {
  const l = conexao().prepare("SELECT * FROM prestadores WHERE cpf = ?").get(soDigitos(cpf)) as Linha | undefined;
  return l ? paraPrestador(l) : null;
}

export function criarPrestador(p: Prestador): Prestador {
  const r = conexao()
    .prepare(`INSERT INTO prestadores (${COLUNAS.join(", ")}) VALUES (${COLUNAS.map(() => "?").join(", ")})`)
    .run(...valores(p));
  salvarFuncaoSeNova(p.funcao, p.servicos);
  return buscarPrestador(Number(r.lastInsertRowid))!;
}

export function atualizarPrestador(id: number, p: Prestador): Prestador | null {
  conexao()
    .prepare(
      `UPDATE prestadores SET ${COLUNAS.map((c) => `${c} = ?`).join(", ")}, atualizado_em = datetime('now', 'localtime') WHERE id = ?`,
    )
    .run(...valores(p), id);
  salvarFuncaoSeNova(p.funcao, p.servicos);
  return buscarPrestador(id);
}

export function excluirPrestador(id: number) {
  conexao().prepare("DELETE FROM prestadores WHERE id = ?").run(id);
}

export function listarFuncoes(): Funcao[] {
  return (conexao().prepare("SELECT * FROM funcoes ORDER BY nome").all() as Linha[]).map(paraFuncao);
}

/** Uma função digitada pela primeira vez vira opção para os próximos cadastros. */
function salvarFuncaoSeNova(nome: string, servicos: string[]) {
  const n = nome.trim();
  if (!n) return;
  conexao()
    .prepare("INSERT OR IGNORE INTO funcoes (nome, servicos) VALUES (?, ?)")
    .run(n, JSON.stringify(servicos.filter((s) => s.trim())));
}
