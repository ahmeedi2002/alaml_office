/**
 * Development & test harness implementing Cloudflare D1Database and R2Bucket interfaces
 * strictly in-memory (using Node 22 built-in node:sqlite ':memory:' + Map for R2).
 *
 * IMPORTANT: This module is ONLY used for automated tests (`npm test`) and local Vite preview
 * (`npm run dev`). Production deployments on Cloudflare Workers bundle `worker/index.ts`
 * directly against native Cloudflare D1 (`DB`) and R2 (`IMAGES`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Env } from '../worker/types';

class InMemoryD1Statement {
  private readonly db: DatabaseSync;
  private readonly sql: string;
  private params: unknown[] = [];

  constructor(db: DatabaseSync, sql: string) {
    this.db = db;
    this.sql = sql;
  }

  bind(...values: unknown[]): this {
    this.params = values;
    return this;
  }

  private normalizeSqlAndParams(): { sql: string; params: Array<string | number | null | Uint8Array> } {
    // Convert D1 numbered positional params (?1, ?2, ...) to standard SQLite ? parameters in order
    const ordered: Array<string | number | null | Uint8Array> = [];
    const convertedSql = this.sql.replace(/\?(\d+)/g, (_match, numStr: string) => {
      const idx = Number.parseInt(numStr, 10) - 1;
      const val = this.params[idx];
      ordered.push((val === undefined ? null : val) as string | number | null | Uint8Array);
      return '?';
    });

    if (ordered.length === 0 && this.params.length > 0) {
      return {
        sql: this.sql,
        params: this.params.map(
          (val) => (val === undefined ? null : val) as string | number | null | Uint8Array
        ),
      };
    }

    return { sql: convertedSql, params: ordered };
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const { sql, params } = this.normalizeSqlAndParams();
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...params) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (colName) return (row[colName] as T) ?? null;
    return { ...row } as T;
  }

  async all<T = Record<string, unknown>>(): Promise<{
    results: T[];
    success: boolean;
    meta: Record<string, unknown>;
  }> {
    const { sql, params } = this.normalizeSqlAndParams();
    const stmt = this.db.prepare(sql);
    const rows = stmt.all(...params) as Record<string, unknown>[];
    return {
      results: rows.map((r) => ({ ...r })) as T[],
      success: true,
      meta: { changes: 0 },
    };
  }

  async run(): Promise<{
    results: unknown[];
    success: boolean;
    meta: { changes: number; last_row_id: number };
  }> {
    const { sql, params } = this.normalizeSqlAndParams();
    const stmt = this.db.prepare(sql);
    const info = stmt.run(...params);
    return {
      results: [],
      success: true,
      meta: {
        changes: Number(info.changes ?? 0),
        last_row_id: Number(info.lastInsertRowid ?? 0),
      },
    };
  }

  executeForBatch() {
    const trimmed = this.sql.trim().toUpperCase();
    if (trimmed.startsWith('SELECT') || trimmed.includes('RETURNING')) {
      return this.all();
    }
    return this.run();
  }
}

class InMemoryD1Database {
  private readonly db: DatabaseSync;

  constructor() {
    this.db = new DatabaseSync(':memory:');
    this.db.exec('PRAGMA foreign_keys = ON;');
  }

  exec(sql: string): void {
    this.db.exec(sql);
  }

  prepare(sql: string): InMemoryD1Statement {
    return new InMemoryD1Statement(this.db, sql);
  }

  async batch(statements: InMemoryD1Statement[]): Promise<unknown[]> {
    const results: unknown[] = [];
    for (const stmt of statements) {
      results.push(await stmt.executeForBatch());
    }
    return results;
  }
}

interface StoredR2Entry {
  key: string;
  data: Uint8Array;
  httpMetadata?: Record<string, string>;
  customMetadata?: Record<string, string>;
  httpEtag: string;
}

class InMemoryR2Bucket {
  private readonly objects = new Map<string, StoredR2Entry>();

  async put(
    key: string,
    value: ArrayBuffer | Uint8Array | string | ReadableStream,
    options?: { httpMetadata?: Record<string, string>; customMetadata?: Record<string, string> }
  ): Promise<StoredR2Entry> {
    let data: Uint8Array;
    if (value instanceof Uint8Array) {
      data = new Uint8Array(value);
    } else if (value instanceof ArrayBuffer) {
      data = new Uint8Array(value);
    } else if (typeof value === 'string') {
      data = new TextEncoder().encode(value);
    } else {
      const buf = await new Response(value).arrayBuffer();
      data = new Uint8Array(buf);
    }

    const entry: StoredR2Entry = {
      key,
      data,
      httpMetadata: options?.httpMetadata,
      customMetadata: options?.customMetadata,
      httpEtag: `"${key}-${data.byteLength}"`,
    };
    this.objects.set(key, entry);
    return entry;
  }

  async get(key: string) {
    const entry = this.objects.get(key);
    if (!entry) return null;
    const copy = new Uint8Array(entry.data);
    return {
      key: entry.key,
      size: copy.byteLength,
      httpEtag: entry.httpEtag,
      httpMetadata: entry.httpMetadata,
      customMetadata: entry.customMetadata,
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(copy);
          controller.close();
        },
      }),
      arrayBuffer: async () => copy.buffer,
    };
  }

  async delete(keys: string | string[]): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const key of list) {
      this.objects.delete(key);
    }
  }

  has(key: string): boolean {
    return this.objects.has(key);
  }

  count(): number {
    return this.objects.size;
  }
}

export function createLocalCloudflareEnv(overrides: Partial<Env> = {}): {
  env: Env;
  r2: InMemoryR2Bucket;
} {
  const d1 = new InMemoryD1Database();
  const migrationsDir = path.resolve(process.cwd(), 'migrations');
  if (fs.existsSync(migrationsDir)) {
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      d1.exec(sql);
    }
  }

  const r2 = new InMemoryR2Bucket();
  const env: Env = {
    DB: d1 as unknown as D1Database,
    IMAGES: r2 as unknown as R2Bucket,
    ENVIRONMENT: 'preview',
    COOKIE_SAMESITE: 'None',
    PUBLIC_CACHE_MAX_AGE: '30',
    SESSION_SECRET: 'local-preview-ephemeral-session-secret-not-for-prod',
    ...overrides,
  };

  return { env, r2 };
}
