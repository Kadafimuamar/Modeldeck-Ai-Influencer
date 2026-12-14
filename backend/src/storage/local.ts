/**
 * Local media storage.
 *
 * Provider URLs are short-lived, so finished media is copied into this
 * service's own storage and served from `/media`. Storage is on disk by
 * default; the same interface can be backed by object storage later.
 */

import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { GeneratedAsset } from "../providers/types.js";

const EXTENSIONS: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

const extensionFor = (contentType: string | null, url: string): string => {
  const type = contentType?.split(";")[0]?.trim().toLowerCase();
  if (type && EXTENSIONS[type]) return EXTENSIONS[type];
  const match = /\.([a-z0-9]{2,5})(?:\?|$)/i.exec(url);
  return match ? `.${match[1]!.toLowerCase()}` : ".bin";
};

export class LocalStorage {
  private readonly root: string;
  private readonly publicOrigin: string;

  constructor(root: string, publicOrigin: string) {
    this.root = root;
    this.publicOrigin = publicOrigin.replace(/\/+$/, "");
  }

  private async write(
    bytes: Buffer,
    contentType: string | null,
    sourceUrl: string,
  ): Promise<GeneratedAsset> {
    const digest = createHash("sha256").update(bytes).digest("hex");
    const name = `${digest.slice(0, 32)}${extensionFor(contentType, sourceUrl)}`;
    const directory = join(this.root, digest.slice(0, 2));
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, name), bytes);
    const isVideo =
      (contentType?.startsWith("video/") ?? false) ||
      /\.(mp4|webm|mov)(\?|$)/i.test(sourceUrl);
    return {
      url: `${this.publicOrigin}/media/${digest.slice(0, 2)}/${name}`,
      contentType,
      width: null,
      height: null,
      isVideo,
    };
  }

  /** Copy a provider-hosted asset into local storage. */
  async copyRemote(asset: GeneratedAsset): Promise<GeneratedAsset> {
    const response = await fetch(asset.url);
    if (!response.ok) {
      throw new Error(
        `Provider asset fetch failed: HTTP ${response.status} ${response.statusText}`,
      );
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    const stored = await this.write(
      bytes,
      asset.contentType ?? response.headers.get("content-type"),
      asset.url,
    );
    return { ...stored, width: asset.width, height: asset.height };
  }

  /** Store bytes that a provider returned directly. */
  async saveBytes(
    bytes: Buffer,
    contentType: string | null,
    label = "asset",
  ): Promise<GeneratedAsset> {
    const name = `${label}-${randomBytes(6).toString("hex")}`;
    const directory = join(this.root, "uploads");
    await mkdir(directory, { recursive: true });
    // The extension is appended to the random name; without it every upload
    // would land on the same extension-only filename and overwrite the last.
    const file = join(directory, `${name}${extensionFor(contentType, name)}`);
    await writeFile(file, bytes);
    return {
      url: `${this.publicOrigin}/media/uploads/${file.split(/[\\/]/).pop()}`,
      contentType,
      width: null,
      height: null,
      isVideo: (contentType?.startsWith("video/") ?? false),
    };
  }
}
