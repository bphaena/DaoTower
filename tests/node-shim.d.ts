// The few things of Node the tests use (tests/ceiling.test.ts reads and writes the printed list), said here so the
// project needs no package of type definitions for them. If @types/node is ever installed, delete this file.
declare module 'node:fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'utf8'): string;
  export function readdirSync(path: string): string[];
  export function writeFileSync(path: string, text: string | Uint8Array): void;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
}
// (tests/landpic.ts writes a picture of the land to look at: a PNG's bytes are packed with this)
declare module 'node:zlib' {
  export function deflateSync(data: Uint8Array): Uint8Array;
}
declare const process: { env: Record<string, string | undefined> };
