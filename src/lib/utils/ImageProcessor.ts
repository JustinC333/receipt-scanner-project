export class ImageProcessor {
  private static async convertHeicToJpeg(buffer: Buffer): Promise<Buffer> {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const convert = require("heic-convert") as (opts: {
      buffer: Buffer
      format: "JPEG"
      quality: number
    }) => Promise<ArrayBuffer>

    const sharp = (await import("sharp")).default

    const outputBuffer = await convert({ buffer, format: "JPEG", quality: 0.9 })
    return sharp(Buffer.from(outputBuffer))
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 75 })
      .toBuffer()
  }

  static async toJpegBuffer(
    buffer: Buffer,
    mimeType: string
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    if (mimeType === "image/heic" || mimeType === "image/heif") {
      return { buffer: await ImageProcessor.convertHeicToJpeg(buffer), mimeType: "image/jpeg" }
    }
    return { buffer, mimeType }
  }
}
