import { isJsonObject, type JsonObject, type JsonValue } from "../json";

/**
 * The site's client for Payload (the cms/ app): content reads, and the
 * synced tables the sync jobs and the health webhook write. It speaks
 * Payload's REST API with the `site` user's API key.
 *
 * Filters use Directus' operator names (`{ field: { _in: [...] } }`), which
 * the sync code was written with; `toWhere()` turns them into Payload's.
 */

const DEFAULT_TIMEOUT_MS = 30_000;
const PAGE_SIZE = 2000;
const WRITE_BATCH_SIZE = 200;
const READ_BATCH_SIZE = 100;

export type Filter = JsonObject;

interface ReadOptions {
  fields?: string[];
  filter?: Filter;
  sort?: string[];
  limit?: number;
  /** How deep relations are filled in; 0 (ids only) by default. */
  depth?: number;
  /** Include drafts (content collections with versions). */
  draft?: boolean;
}

interface FindResponse<T> {
  docs: T[];
  hasNextPage: boolean;
}

interface ErrorBody {
  errors?: Array<{ message?: string }>;
  error?: string;
}

export interface UpsertResult {
  created: number;
  updated: number;
  skipped: number;
}

function readEnv(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (fromProcess !== undefined) return fromProcess;
  // SAFETY: Astro types import.meta.env with known keys only; these are
  // read by name at runtime (it is undefined outside Vite).
  const env = import.meta.env as Record<string, string | undefined> | undefined;
  return env?.[name];
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const OPERATORS = new Map([
  ["_eq", "equals"],
  ["_neq", "not_equals"],
  ["_in", "in"],
  ["_nin", "not_in"],
  ["_gt", "greater_than"],
  ["_gte", "greater_than_equal"],
  ["_lt", "less_than"],
  ["_lte", "less_than_equal"],
  ["_contains", "like"],
]);

/** A Directus-style filter as a Payload `where`. */
export function toWhere(filter: Filter): JsonObject {
  const where: JsonObject = {};
  for (const [key, value] of Object.entries(filter)) {
    if ((key === "_and" || key === "_or") && Array.isArray(value)) {
      where[key.slice(1)] = value.filter(isJsonObject).map(toWhere);
      continue;
    }
    if (!isJsonObject(value)) {
      where[key] = { equals: value };
      continue;
    }
    const condition: JsonObject = {};
    for (const [operator, operand] of Object.entries(value)) {
      if (operator === "_null") condition.exists = operand !== true;
      else if (operator === "_nnull") condition.exists = operand === true;
      else {
        const name = OPERATORS.get(operator);
        if (!name) throw new Error(`Unsupported filter operator ${operator}`);
        condition[name] = operand;
      }
    }
    where[key] = condition;
  }
  return where;
}

/** Nested objects as `a[b][c]=v` pairs, the query format Payload reads. */
function appendQuery(
  params: URLSearchParams,
  prefix: string,
  value: JsonValue,
): void {
  if (value === null) {
    params.append(prefix, "null");
  } else if (Array.isArray(value)) {
    value.forEach((item, index) =>
      appendQuery(params, `${prefix}[${index}]`, item),
    );
  } else if (isJsonObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      appendQuery(params, `${prefix}[${key}]`, item);
    }
  } else {
    params.append(prefix, String(value));
  }
}

function isBlank(value: JsonValue | undefined): boolean {
  return value === undefined || value === null || value === "";
}

/** Sorted keys, so rows compare equal whatever order their fields came in. */
function canonicalize(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (isJsonObject(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalize(entry)]),
    );
  }
  return value;
}

/** The fields of `row` that `item` sets: other jobs may fill the rest. */
function pick(row: JsonObject, item: JsonObject): JsonObject {
  return Object.fromEntries(
    Object.keys(item).map((key) => [key, row[key] ?? null]),
  );
}

const comparable = (item: JsonObject) => JSON.stringify(canonicalize(item));

export class StoreError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "StoreError";
  }
}

export class PersonalDataStore {
  private readonly baseUrl: string;

  constructor(
    baseUrl: string,
    private readonly apiKey: string,
  ) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  /** A Payload REST call under /api, with retries on server errors. */
  async request<T>(
    path: string,
    init: RequestInit & { query?: JsonObject; retries?: number } = {},
  ): Promise<T> {
    const { query, retries = 2, headers, ...rest } = init;
    const url = new URL(`${this.baseUrl}/api${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      appendQuery(url.searchParams, key, value);
    }

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const requestHeaders = new Headers(headers);
        requestHeaders.set("Accept", "application/json");
        requestHeaders.set("Authorization", `users API-Key ${this.apiKey}`);
        if (rest.body) requestHeaders.set("Content-Type", "application/json");
        const response = await fetch(url, {
          ...rest,
          headers: requestHeaders,
          signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
        });
        // SAFETY: T is what the caller's endpoint returns; a body that is
        // not JSON is null and handled below.
        const body = (await response.json().catch(() => null)) as
          | (T & ErrorBody)
          | null;
        if (!response.ok) {
          const message =
            body?.errors?.[0]?.message ??
            body?.error ??
            `Payload request failed with status ${response.status}`;
          throw new StoreError(`${path}: ${message}`, response.status);
        }
        if (body === null) {
          throw new StoreError(`${path}: unreadable body`, 502);
        }
        return body;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const retryable =
          !(lastError instanceof StoreError) ||
          lastError.status === 429 ||
          lastError.status >= 500;
        if (attempt < retries && retryable) {
          await delay(250 * 2 ** attempt);
          continue;
        }
        throw lastError;
      }
    }
    throw lastError ?? new Error("Payload request failed");
  }

  /** A file or other unparsed response (media under /api/media/file). */
  async fetchRaw(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `users API-Key ${this.apiKey}`);
    return fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  }

  private findQuery(options: ReadOptions, limit: number, page: number) {
    const query: JsonObject = {
      limit,
      page,
      depth: options.depth ?? 0,
    };
    if (options.fields && !options.fields.includes("*")) {
      query.select = Object.fromEntries(
        options.fields.map((field) => [field, true]),
      );
    }
    if (options.filter) query.where = toWhere(options.filter);
    if (options.sort?.length) query.sort = options.sort.join(",");
    if (options.draft) query.draft = true;
    return query;
  }

  async readAll<T extends object>(
    collection: string,
    options: ReadOptions = {},
  ): Promise<T[]> {
    const limit = options.limit ?? PAGE_SIZE;
    const rows: T[] = [];
    for (let page = 1; ; page++) {
      const result = await this.request<FindResponse<T>>(`/${collection}`, {
        query: this.findQuery(options, limit, page),
      });
      rows.push(...result.docs);
      if (!result.hasNextPage) return rows;
    }
  }

  async readOne<T extends object>(
    collection: string,
    id: string,
    fields?: string[],
  ): Promise<T | null> {
    const rows = await this.readAll<T>(collection, {
      fields,
      filter: { id: { _eq: id } },
      limit: 1,
    });
    return rows[0] ?? null;
  }

  /** A global (the homepage), its latest draft with `draft`. */
  readGlobal<T extends object>(
    slug: string,
    depth = 0,
    draft = false,
  ): Promise<T> {
    const query: JsonObject = { depth };
    if (draft) query.draft = true;
    return this.request<T>(`/globals/${slug}`, { query });
  }

  private async bulk(
    collection: string,
    key: "create" | "update",
    items: JsonObject[],
  ): Promise<void> {
    for (const batch of chunk(items, WRITE_BATCH_SIZE)) {
      await this.request(`/${collection}/bulk`, {
        method: "POST",
        body: JSON.stringify({ [key]: batch }),
      });
    }
  }

  createMany(collection: string, items: JsonObject[]): Promise<void> {
    return this.bulk(collection, "create", items);
  }

  /** Each item names its row by `id` and sets only the fields it has. */
  updateMany(collection: string, items: JsonObject[]): Promise<void> {
    return this.bulk(collection, "update", items);
  }

  async updateOne(
    collection: string,
    id: string,
    item: JsonObject,
  ): Promise<void> {
    await this.request(`/${collection}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(item),
    });
  }

  async deleteOne(collection: string, id: string): Promise<void> {
    await this.request(`/${collection}/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  async deleteMany(collection: string, ids: string[]): Promise<void> {
    for (const batch of chunk(ids, READ_BATCH_SIZE)) {
      await this.request(`/${collection}`, {
        method: "DELETE",
        query: { where: { id: { in: batch } } },
      });
    }
  }

  private async existing(
    collection: string,
    items: Array<JsonObject & { id: string }>,
    fields?: string[],
  ): Promise<Map<string, JsonObject>> {
    const rows = new Map<string, JsonObject>();
    for (const ids of chunk(
      items.map((item) => item.id),
      READ_BATCH_SIZE,
    )) {
      const found = await this.readAll<JsonObject>(collection, {
        fields,
        filter: { id: { _in: ids } },
        limit: READ_BATCH_SIZE,
      });
      for (const row of found) rows.set(String(row.id), row);
    }
    return rows;
  }

  async upsertMany(
    collection: string,
    items: Array<JsonObject & { id: string }>,
    immutable = false,
  ): Promise<UpsertResult> {
    if (items.length === 0) return { created: 0, updated: 0, skipped: 0 };
    const existing = await this.existing(collection, items);
    const creates: typeof items = [];
    const updates: typeof items = [];
    let skipped = 0;
    for (const item of items) {
      const current = existing.get(item.id);
      if (!current) creates.push(item);
      else if (
        immutable ||
        comparable(pick(current, item)) === comparable(item)
      )
        skipped += 1;
      else updates.push(item);
    }
    await this.createMany(collection, creates);
    await this.updateMany(collection, updates);
    return { created: creates.length, updated: updates.length, skipped };
  }

  /**
   * Create new rows; on existing ones only fill the fields that are still
   * empty, so values stored earlier (from another source) are never replaced.
   */
  async fillMany(
    collection: string,
    items: Array<JsonObject & { id: string }>,
  ): Promise<UpsertResult> {
    if (items.length === 0) return { created: 0, updated: 0, skipped: 0 };
    const fields = [
      "id",
      ...new Set(items.flatMap((item) => Object.keys(item))),
    ];
    const existing = await this.existing(collection, items, fields);
    const creates: typeof items = [];
    const updates: JsonObject[] = [];
    for (const item of items) {
      const current = existing.get(item.id);
      if (!current) {
        creates.push(item);
        continue;
      }
      const missing = Object.entries(item).filter(
        ([key, value]) => !isBlank(value) && isBlank(current[key]),
      );
      if (missing.length > 0) {
        updates.push({ id: item.id, ...Object.fromEntries(missing) });
      }
    }
    await this.createMany(collection, creates);
    await this.updateMany(collection, updates);
    return {
      created: creates.length,
      updated: updates.length,
      skipped: items.length - creates.length - updates.length,
    };
  }
}

let store: PersonalDataStore | undefined;

export function getStore(): PersonalDataStore {
  if (store) return store;
  const baseUrl = readEnv("PAYLOAD_URL") ?? "http://127.0.0.1:3100";
  const apiKey = readEnv("PAYLOAD_API_KEY") ?? "";
  if (!apiKey) throw new Error("PAYLOAD_API_KEY is not set");
  store = new PersonalDataStore(baseUrl, apiKey);
  return store;
}
