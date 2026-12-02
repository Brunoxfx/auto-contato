import sharp, { type Sharp } from "sharp";

export interface Variante {
  nome: string;
  imagem: Buffer;
}

const LARGURA_DOC = 2800; // largura do documento recortado (letras miúdas ficam com ~25–30px)
const LARGURA_MAX = 4200;

interface Caixa {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Canal "máximo" (V do HSV): para cada pixel, o maior entre R, G e B.
 * O fundo de segurança do RG/CNH (linhas verdes, rosas, azuis) fica claro, porque
 * sempre tem algum canal alto, enquanto o texto preto/cinza/azul-escuro continua escuro.
 */
async function canalMaximo(img: Sharp): Promise<{ dados: Buffer; largura: number; altura: number }> {
  const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const c = info.channels;
  const out = Buffer.alloc(info.width * info.height);
  for (let i = 0, j = 0; j < out.length; i += c, j++) {
    const r = data[i], g = data[i + 1] ?? r, b = data[i + 2] ?? r;
    out[j] = r > g ? (r > b ? r : b) : g > b ? g : b;
  }
  return { dados: out, largura: info.width, altura: info.height };
}

const cinzaRaw = (dados: Buffer, largura: number, altura: number) =>
  sharp(dados, { raw: { width: largura, height: altura, channels: 1 } });

/** Limiar de Otsu sobre um histograma de 256 tons. */
function otsu(px: Uint8Array | Buffer): number {
  const hist = new Array(256).fill(0);
  for (const v of px) hist[v]++;
  const total = px.length;
  let soma = 0;
  for (let i = 0; i < 256; i++) soma += i * hist[i];
  let somaB = 0, pesoB = 0, melhor = 0, limiar = 128;
  for (let t = 0; t < 256; t++) {
    pesoB += hist[t];
    if (!pesoB) continue;
    const pesoF = total - pesoB;
    if (!pesoF) break;
    somaB += t * hist[t];
    const mB = somaB / pesoB, mF = (soma - somaB) / pesoF;
    const entre = pesoB * pesoF * (mB - mF) ** 2;
    if (entre > melhor) {
      melhor = entre;
      limiar = t;
    }
  }
  return limiar;
}

/**
 * Acha o documento na foto: maior região clara (ou escura, se a mesa for mais clara)
 * numa versão reduzida da imagem. Retorna null se não houver um recorte confiável.
 */
async function acharDocumento(dados: Buffer, largura: number, altura: number): Promise<Caixa | null> {
  const L = 320;
  const escala = largura / L;
  const H = Math.round(altura / escala);
  const peq = await cinzaRaw(dados, largura, altura).resize(L, H).blur(1.5).toColourspace("b-w").raw().toBuffer();
  const t = otsu(peq);

  for (const claro of [true, false]) {
    const mascara = new Uint8Array(L * H);
    for (let i = 0; i < peq.length; i++) mascara[i] = (claro ? peq[i] > t : peq[i] <= t) ? 1 : 0;

    // Maior componente conectado (busca em largura).
    const visto = new Uint8Array(L * H);
    let melhor: { area: number; x0: number; y0: number; x1: number; y1: number } | null = null;
    const fila = new Int32Array(L * H);
    for (let s = 0; s < mascara.length; s++) {
      if (!mascara[s] || visto[s]) continue;
      let ini = 0, fim = 0, area = 0, x0 = L, y0 = H, x1 = 0, y1 = 0;
      fila[fim++] = s;
      visto[s] = 1;
      while (ini < fim) {
        const p = fila[ini++], x = p % L, y = (p / L) | 0;
        area++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const q of [p - 1, p + 1, p - L, p + L]) {
          if (q < 0 || q >= mascara.length || visto[q] || !mascara[q]) continue;
          if ((q === p - 1 && x === 0) || (q === p + 1 && x === L - 1)) continue;
          visto[q] = 1;
          fila[fim++] = q;
        }
      }
      if (!melhor || area > melhor.area) melhor = { area, x0, y0, x1, y1 };
    }
    if (!melhor) continue;

    const w = melhor.x1 - melhor.x0 + 1, h = melhor.y1 - melhor.y0 + 1;
    const fracaoQuadro = (w * h) / (L * H);
    const preenchimento = melhor.area / (w * h); // um cartão é um retângulo cheio
    const proporcao = Math.max(w, h) / Math.min(w, h);
    if (fracaoQuadro < 0.025 || fracaoQuadro > 0.9 || preenchimento < 0.55 || proporcao > 2.6) continue;

    const margem = 0.03;
    const left = Math.max(0, Math.floor((melhor.x0 - w * margem) * escala));
    const top = Math.max(0, Math.floor((melhor.y0 - h * margem) * escala));
    return {
      left,
      top,
      width: Math.min(largura - left, Math.ceil(w * (1 + 2 * margem) * escala)),
      height: Math.min(altura - top, Math.ceil(h * (1 + 2 * margem) * escala)),
    };
  }
  return null;
}

/**
 * Versões tratadas da foto, da mais promissora para a menos. O extrator tenta cada uma
 * e fica com a que gerar a melhor leitura.
 *  - "documento": recorta o documento, amplia e apaga o fundo de segurança colorido.
 *  - "documento-contraste": idem + contraste por região (luz irregular, reflexo).
 *  - "documento-limiar": preto e branco (Otsu), para fotos lavadas ou escuras.
 *  - "foto-inteira": sem recorte, caso o documento não tenha sido achado direito.
 */
export async function* variantes(imagem: Buffer, graus = 0): AsyncGenerator<Variante> {
  let img = sharp(imagem, { failOn: "none" }).rotate(); // rotação do celular (EXIF)
  if (graus) img = sharp(await img.toBuffer()).rotate(graus);
  const { dados, largura, altura } = await canalMaximo(img);
  const sufixo = graus ? `@${graus}°` : "";

  const caixa = await acharDocumento(dados, largura, altura);
  const recorte = caixa ? cinzaRaw(dados, largura, altura).extract(caixa) : cinzaRaw(dados, largura, altura);
  const larguraRecorte = caixa?.width ?? largura;
  const alvo = caixa ? LARGURA_DOC : Math.min(Math.max(largura, 2400), LARGURA_MAX);
  const doc = await recorte
    .resize({ width: alvo, kernel: larguraRecorte < alvo ? "lanczos3" : "mitchell" })
    .png()
    .toBuffer();
  const nome = caixa ? "documento" : "foto-inteira";

  yield { nome: nome + sufixo, imagem: await sharp(doc).normalise().sharpen({ sigma: 0.7 }).png().toBuffer() };
  if (graus) return; // nas rotações basta a melhor variante

  yield {
    nome: nome + "-contraste",
    imagem: await sharp(doc).clahe({ width: 64, height: 64, maxSlope: 3 }).normalise().png().toBuffer(),
  };

  const norm = await sharp(doc).normalise().median(3).toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
  yield {
    nome: nome + "-limiar",
    imagem: await sharp(norm.data, { raw: { width: norm.info.width, height: norm.info.height, channels: 1 } })
      .threshold(otsu(norm.data))
      .png()
      .toBuffer(),
  };

  if (caixa) {
    const inteira = await cinzaRaw(dados, largura, altura)
      .resize({ width: Math.min(Math.max(largura, 2400), LARGURA_MAX) })
      .normalise()
      .png()
      .toBuffer();
    yield { nome: "foto-inteira", imagem: inteira };
  }
}
