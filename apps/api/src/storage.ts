import { createReadStream } from "node:fs";
import { access, constants, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { Readable } from "node:stream";
import type { Config } from "./config.ts";

/**
 * Where product photos are kept. Only the interface is used by the routes,
 * so a cloud store (Amazon S3) can be added later without touching them.
 */
export interface Storage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Readable; contentType: string; size: number } | null>;
  delete(keys: string[]): Promise<void>;
  /** Throws when the store can't be used (for the readiness check). */
  check(): Promise<void>;
}

/** Photo keys look like products/<uuid>/<name>.webp; nothing else is allowed (no "../"). */
const KEY_RE = /^products\/[0-9a-f-]{36}\/[\w.-]{1,80}\.(webp|jpe?g|png|avif)$/;

export function isValidKey(key: string): boolean {
  return KEY_RE.test(key) && !key.includes("..");
}

const TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  avif: "image/avif",
};

export function contentTypeFor(key: string): string {
  return TYPES[key.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
}

export function createStorage(config: Pick<Config, "STORAGE_DRIVER" | "STORAGE_DIR">): Storage {
  // Only "local" exists today; Project 3 adds S3.
  return localStorage(resolve(config.STORAGE_DIR));
}

function localStorage(root: string): Storage {
  const pathFor = (key: string) => {
    if (!isValidKey(key)) throw new Error(`Invalid storage key: ${key}`);
    return join(root, key);
  };
  return {
    async put(key, body) {
      const file = pathFor(key);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, body);
    },
    async get(key) {
      if (!isValidKey(key)) return null;
      const file = join(root, key);
      try {
        const info = await stat(file);
        return { body: createReadStream(file), contentType: contentTypeFor(key), size: info.size };
      } catch {
        return null;
      }
    },
    async delete(keys) {
      for (const key of keys) {
        if (isValidKey(key)) await rm(join(root, key), { force: true });
      }
    },
    async check() {
      await mkdir(root, { recursive: true });
      await access(root, constants.W_OK);
    },
  };
}
