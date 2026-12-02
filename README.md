# Contratos · Produtiva Engenharia

Sistema local para **cadastrar prestadores de serviço** e gerar o **Contrato de Prestação de Serviços** a partir do modelo oficial da Produtiva (`templates/original.docx`).

- Solte a foto ou PDF do **RG (antigo ou CIN), CNH ou comprovante de residência** e os campos se preenchem sozinhos (OCR local, os documentos não saem do computador).
- **CEP** completa rua, bairro, cidade e UF pelo ViaCEP.
- **Função** escolhida preenche os serviços da Cláusula 1ª. Funções novas ficam salvas.
- **Dados bancários e chave PIX** validados e impressos no contrato.
- **Prévia ao vivo** do contrato no papel timbrado enquanto você digita.
- Gera **PDF** (pelo Microsoft Word ou pelo LibreOffice) ou **DOCX**, mantendo logo, cabeçalho e formatação do original.

---

## Sumário

1. [O que precisa estar instalado](#1-o-que-precisa-estar-instalado)
2. [Instalação no Windows](#2-instalação-no-windows)
3. [Instalação no macOS](#3-instalação-no-macos)
4. [Instalação no Linux (Ubuntu/Debian)](#4-instalação-no-linux-ubuntudebian)
5. [Baixar o código e rodar](#5-baixar-o-código-e-rodar)
6. [Levar os cadastros para outro computador](#6-levar-os-cadastros-para-outro-computador)
7. [Atualizar para a versão mais nova](#7-atualizar-para-a-versão-mais-nova)
8. [Usar pelo celular na mesma rede](#8-usar-pelo-celular-na-mesma-rede-opcional)
9. [Configurações opcionais](#9-configurações-opcionais)
10. [Problemas comuns](#10-problemas-comuns)
11. [Para desenvolvedores](#11-para-desenvolvedores)

---

## 1. O que precisa estar instalado

| Ferramenta | Versão | Para quê | Obrigatório? |
|---|---|---|---|
| **Git** | qualquer recente | baixar e atualizar o código | Sim |
| **Node.js** | **24 LTS** (mínimo 22.13) | rodar o sistema | Sim |
| **Microsoft Word** (Office) | 2013 ou mais novo, Windows | converter o contrato para **PDF** (preferido: o modelo foi feito no Word) | Um dos dois, para ter PDF |
| **LibreOffice** | 7 ou mais novo | converter para **PDF** quando não houver Word (ou em macOS/Linux) | Um dos dois, para ter PDF |
| Navegador | Chrome, Edge ou Firefox | usar o sistema | Sim |
| Internet | só na 1ª leitura de documento e para o CEP | baixar o modelo de OCR (~2,5 MB) e consultar o ViaCEP | Parcial |

> O banco de dados (SQLite) já vem embutido no Node.js 24. **Não é preciso instalar banco de dados.**
>
> **PDF:** se o computador já tem o **Microsoft Office/Word** instalado e ativado, o sistema usa o Word sozinho e **não é preciso instalar o LibreOffice**. Sem Word nem LibreOffice, o contrato sai em DOCX.

---

## 2. Instalação no Windows

Abra o **Terminal** (ou PowerShell): menu Iniciar, digite `terminal`, Enter. Rode um comando de cada vez:

```powershell
winget install --id Git.Git -e
```

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

Só se o computador **não** tiver o Microsoft Word:

```powershell
winget install --id TheDocumentFoundation.LibreOffice -e
```

**Feche o terminal e abra de novo** (para ele enxergar os programas novos) e confira:

```powershell
git --version
node -v
npm -v
```

`node -v` deve mostrar `v24.x.x` (ou pelo menos `v22.13`).

> **Sem o `winget`?** Baixe os instaladores e clique em "Avançar" até o fim:
> - Git: https://git-scm.com/download/win
> - Node.js (versão **LTS**): https://nodejs.org/pt
> - LibreOffice (só se não tiver o Word): https://pt-br.libreoffice.org/baixe-ja/libreoffice-novo/

---

## 3. Instalação no macOS

Instale o [Homebrew](https://brew.sh/) se ainda não tiver:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Depois:

```bash
brew install git node@24
```

```bash
brew link --overwrite node@24
```

```bash
brew install --cask libreoffice
```

Confira com `node -v` (deve ser `v24.x.x`).

---

## 4. Instalação no Linux (Ubuntu/Debian)

```bash
sudo apt update && sudo apt install -y git curl libreoffice-writer
```

Node.js 24 pelo NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
```

```bash
sudo apt install -y nodejs
```

Confira com `node -v`.

---

## 5. Baixar o código e rodar

### 5.1 Baixar (só na primeira vez)

Escolha a pasta onde o sistema vai ficar (por exemplo, a sua pasta de usuário) e baixe o código do GitHub:

```bash
cd ~
```

```bash
git clone https://github.com/Brunoxfx/auto-contato.git
```

```bash
cd auto-contato
```

> Repositório: https://github.com/Brunoxfx/auto-contato. Se ele estiver **privado**, o Git abre uma janela para você entrar na sua conta do GitHub (só na primeira vez).

### 5.2 Instalar as dependências (só na primeira vez)

```bash
npm install
```

### 5.3 Rodar

**Jeito mais fácil (Windows):** dê dois cliques em **`iniciar.bat`** na pasta do projeto. Ele instala o que faltar, prepara o sistema e abre o navegador. Deixe a janela preta aberta enquanto usa.

**Pelo terminal (qualquer sistema):**

```bash
npm run build
```

```bash
npm start
```

Abra **http://localhost:3000** no navegador. Para parar, aperte `Ctrl + C` no terminal.

> Na **primeira leitura de documento**, o sistema baixa o modelo de português do OCR (precisa de internet uma vez). Depois funciona offline.

---

## 6. Levar os cadastros para outro computador

O código vai pelo GitHub, mas **os cadastros não vão** (por segurança, contêm dados pessoais). Eles ficam num único arquivo:

```
auto-contato/data/app.db
```

Para levar os cadastros:

1. **Feche o sistema** nos dois computadores.
2. Copie `data/app.db` do computador antigo (pendrive, rede, nuvem privada).
3. Cole na pasta `data/` do projeto no computador novo (crie a pasta `data` se não existir).
4. Abra o sistema de novo.

> **Backup:** copie esse mesmo arquivo de vez em quando para um local seguro. Ele é o seu cadastro inteiro.
>
> **LGPD:** esse arquivo tem CPF, endereço e dados bancários dos prestadores. Não envie por e-mail aberto, nem coloque em pasta pública ou no GitHub.

---

## 7. Atualizar para a versão mais nova

Dentro da pasta do projeto:

```bash
git pull
```

```bash
npm install
```

Depois rode de novo (`iniciar.bat` ou `npm run build` + `npm start`). Os cadastros em `data/app.db` são mantidos. O banco é atualizado sozinho quando há campos novos.

---

## 8. Usar pelo celular na mesma rede (opcional)

Útil para tirar a foto do RG direto pelo celular.

Por segurança, `npm start` e o `iniciar.bat` só atendem o próprio computador. Para liberar na rede:

1. Prepare e rode o sistema aceitando conexões da rede:

   ```bash
   npm run build
   ```

   ```bash
   npm run start:rede
   ```

2. Descubra o IP do computador (Windows: `ipconfig`, procure "Endereço IPv4", ex.: `192.168.0.15`).
3. No celular, conectado ao **mesmo Wi-Fi**, abra `http://192.168.0.15:3000`.
4. Se o Windows perguntar sobre o Firewall, permita em **redes privadas**.

> Só faça isso em rede de confiança (escritório/casa). Qualquer pessoa na mesma rede consegue abrir o sistema.

---

## 9. Configurações opcionais

Crie um arquivo **`.env.local`** na raiz do projeto, se precisar:

```ini
# Caminho do LibreOffice, se instalou em outro lugar
SOFFICE_PATH=C:\Program Files\LibreOffice\program\soffice.exe

# Usar o LibreOffice mesmo com o Word instalado
PDF_MOTOR=libreoffice

# Salva as imagens e textos de cada tentativa de OCR em data/ocr-debug (para diagnosticar leituras ruins)
OCR_DEBUG=1
```

Depois de mudar, reinicie o sistema.

---

## 10. Problemas comuns

| Problema | Solução |
|---|---|
| `'node' não é reconhecido…` / `command not found: node` | O Node não foi instalado ou o terminal foi aberto antes da instalação. Feche e abra o terminal. Se continuar, reinstale o Node (seção 2). |
| `npm.ps1 não pode ser carregado porque a execução de scripts foi desabilitada` (PowerShell) | Use o **Prompt de Comando** (`cmd`) ou o **Git Bash** no lugar do PowerShell, ou rode `npm.cmd install` / `npm.cmd start`. |
| `node -v` mostra versão menor que 22.13 | Atualize o Node: `winget upgrade --id OpenJS.NodeJS.LTS -e` (Windows) ou repita a instalação. |
| Aviso amarelo "**Nenhum conversor de PDF encontrado**" | O computador não tem Microsoft Word nem LibreOffice. Instale um dos dois e reinicie o sistema. LibreOffice em outro lugar? Configure `SOFFICE_PATH` (seção 9). |
| Pede PDF mas baixa DOCX, mesmo com o Word instalado | Abra o Word uma vez à mão e feche avisos de ativação, login da conta Microsoft ou "Modo de Exibição Protegido". Confira se o Office está ativado. O sistema usa o Word escondido, e um aviso pendente faz a conversão falhar; nesse caso ele entrega o DOCX. |
| `EADDRINUSE: address already in use :::3000` | O sistema já está aberto em outra janela. Feche a outra janela, ou rode em outra porta: `npm start -- -p 3001` e abra `http://localhost:3001`. |
| `npm ERR! code EEXIST` ou erro de cache no `npm install` | `npm cache clean --force` e depois `npm install` de novo. |
| Erro ao instalar o `sharp` (`npm install`) | Confira se o Node é 64 bits e versão 24. Depois: apague a pasta `node_modules` e rode `npm install` de novo. |
| Foto do iPhone não é aceita (HEIC) | No iPhone: **Ajustes › Câmera › Formatos › Mais Compatível** (salva em JPG). Ou envie a foto por WhatsApp/e-mail, que converte para JPG. |
| OCR não pega os dados | Foto de frente, reta, sem reflexo, com o documento ocupando boa parte da imagem. Clique em **"ver o que foi lido"** no aviso do upload para ver o que o OCR leu. Os campos sempre podem ser preenchidos à mão. |
| CEP não preenche o endereço | O ViaCEP precisa de internet. Confira a conexão ou preencha manualmente. |
| `git clone` pede senha e não aceita | O GitHub não aceita a senha da conta no Git. Entre pela janela de login que o Git abre, ou crie um **token** (GitHub › Settings › Developer settings › Personal access tokens) e use-o como senha. |

---

## 11. Para desenvolvedores

### Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Modo desenvolvimento, com recarga automática (http://localhost:3000) |
| `npm run build` | Gera a versão otimizada |
| `npm start` | Roda a versão otimizada (depois do `build`), só neste computador |
| `npm run start:rede` | Igual ao `start`, mas acessível por outros aparelhos da rede (seção 8) |
| `npm test` | Testes automáticos (OCR, validadores, contrato) |
| `npm run lint` | Verificação de código |
| `npm run template` | Regenera `templates/contrato-base.docx` a partir de `templates/original.docx` |

### Tecnologias

- **Next.js 16 + React 19 + TypeScript**, um único processo (telas + API)
- **Tailwind CSS 4**, ícones `lucide-react`, animações `motion`, avisos `sonner`
- **SQLite** pelo `node:sqlite` nativo do Node (arquivo `data/app.db`)
- **OCR:** `tesseract.js` (português) + `sharp` (recorte do documento, remoção do fundo de segurança, contraste) + `pdf-parse` (PDFs)
- **Contrato:** `docxtemplater` + `pizzip` (DOCX); PDF pelo Microsoft Word (automação COM via PowerShell, no Windows) ou pelo LibreOffice headless
- **CEP:** ViaCEP, consultado direto pelo navegador

### Estrutura

```
templates/original.docx        modelo oficial (não editar à mão)
templates/contrato-base.docx   modelo com os campos {nome}, {cpf}... (gerado)
scripts/criar-template.ts      gera o contrato-base e aplica correções de texto
src/app/                       telas (lista e cadastro) e rotas de API
src/components/                formulário, prévia, upload, dados bancários
src/lib/db.ts                  banco SQLite e migrações
src/lib/contrato.ts            preenche o DOCX e converte para PDF
src/lib/ocr/                   pré-processamento, leitura e parsers de RG/CIN/CNH/comprovante
data/                          banco e cache do OCR (fora do Git)
```

### Mudar o texto do contrato

1. Substitua `templates/original.docx` pela nova versão (mantendo as linhas `NOME:`, `CPF:`, `ENDEREÇO:`, `NATURALIDADE:`, `FUNÇÃO:`, a linha `- ` da Cláusula 1ª e a data `São Paulo, dd de mês de aaaa.`).
2. Rode:

   ```bash
   npm run template
   ```

3. Se mudou o texto, ajuste também a prévia em `src/components/PreviaContrato.tsx`.
