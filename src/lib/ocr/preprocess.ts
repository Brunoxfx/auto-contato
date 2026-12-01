import sharp from "sharp";

/**
 * Prepara a foto do documento para o Tesseract: corrige a rotação do celular (EXIF),
 * deixa em ~2000px de largura, tons de cinza, contraste normalizado e um pouco de nitidez.
 */
export async function preprocessar(imagem: Buffer): Promise<Buffer> {
  return sharp(imagem, { failOn: "none" })
    .rotate()
    .resize({ width: 2000, withoutEnlargement: false, fit: "inside" })
    .grayscale()
    .normalize()
    .sharpen({ sigma: 1 })
    .png()
    .toBuffer();
}
