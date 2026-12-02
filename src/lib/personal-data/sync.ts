import { createHash, randomUUID } from "node:crypto";

import {
  isJsonObject,
  parseJson,
  type JsonObject,
  type JsonValue,
} from "../json";
import { getPersonalDataDirectus, type PersonalDataDirectus } from "./directus";
import type { DataSourceRow, SyncMode, SyncResult, SyncSource } from "./model";
import { SOURCE_LABELS, SYNC_SOURCES } from "./model";

const GITHUB_GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
const LEETCODE_GRAPHQL_ENDPOINT = "https://leetcode.com/graphql";
const HEVY_API_ENDPOINT = "https://api.hevyapp.com/v1";
const WETRAKR_API_ENDPOINT = "https://api.wetrakr.com";
const BLUESKY_API_ENDPOINT = "https://public.api.bsky.app";
const BLUESKY_ACTOR = "rgo.pt";
const USERNAME = "rodrgds";

interface ImportResult extends SyncResult {
  state?: JsonObject | null;
}

function readEnv(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (fromProcess !== undefined) return fromProcess;

  // SAFETY: Astro types import.meta.env with known keys only; the sync
  // sources are configured through arbitrary env names at runtime.
  const env = import.meta.env as Record<string, string | undefined>;
  return env[name];
}

function isJsonString(value: JsonValue): value is string {
  return typeof value === "string";
}

function isJsonNumber(value: JsonValue): value is number {
  return typeof value === "number";
}

/** Coerce a JSON value to an object, treating anything else as empty. */
function asRecord(value: JsonValue | undefined): JsonObject {
  return value !== undefined && isJsonObject(value) ? value : {};
}

function asRecords(value: JsonValue | undefined): JsonObject[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

function asStrings(value: JsonValue | undefined): string[] {
  return Array.isArray(value) ? value.filter(isJsonString) : [];
}

function asString(value: JsonValue | undefined): string {
  return value !== undefined && isJsonString(value) ? value : "";
}

function asNumber(value: JsonValue | undefined): number {
  const number =
    value !== undefined && isJsonNumber(value) ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

async function requestJson<T>(
  input: string | URL,
  init: RequestInit = {},
  retries = 2,
): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(input, {
        ...init,
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) {
        const details = (await response.text()).slice(0, 500);
        throw new Error(
          `Upstream request failed (${response.status}): ${details}`,
        );
      }
      // SAFETY: callers own T and the endpoint returns JSON; a payload that
      // does not match T is handled by the per-source coercion helpers.
      return (await response.json()) as T;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt === retries) break;
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
  throw lastError;
}

function requireEnv(name: string): string {
  const value = readEnv(name);
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

/** Daily counts for the `contributions` table (GitHub, LeetCode). */
async function writeContributions(
  directus: PersonalDataDirectus,
  source: "github" | "leetcode",
  daily: Map<string, number>,
): Promise<number> {
  const result = await directus.upsertMany(
    "contributions",
    [...daily].map(([date, count]) => ({
      id: `${source}:${date}`,
      source,
      date,
      count,
    })),
  );
  return result.created + result.updated;
}

async function githubGraphql(
  token: string,
  query: string,
  variables: JsonObject,
  allowPartial = false,
): Promise<{ data: JsonObject; errors: JsonObject[] }> {
  const response = await requestJson<JsonObject>(GITHUB_GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "rgo.pt personal data importer",
    },
    body: JSON.stringify({ query, variables }),
  });
  const errors = asRecords(response.errors);
  if (errors.length > 0 && !allowPartial) {
    throw new Error(`GitHub GraphQL error: ${asString(errors[0].message)}`);
  }
  return { data: asRecord(response.data), errors };
}

const GITHUB_REPO_PAGE = `
  pageInfo { hasNextPage endCursor }
  nodes {
    name
    owner { login }
    description
    url
    isFork
    isArchived
    stargazerCount
    forkCount
    createdAt
    pushedAt
    primaryLanguage { name }
    languages(first: 12, orderBy: {field: SIZE, direction: DESC}) {
      edges { size node { name } }
    }
  }`;

/** Every repository a paged `repositories` connection lists, up to 1,000. */
async function githubRepos(
  token: string,
  connection: string,
  login: string,
): Promise<JsonObject[]> {
  const nodes: JsonObject[] = [];
  let after: string | null = null;
  for (let page = 0; page < 10; page++) {
    const { data } = await githubGraphql(
      token,
      `query($login: String!, $after: String) { ${connection} }`,
      { login, after },
    );
    const owner = asRecord(data.user ?? data.organization);
    const repos = asRecord(owner.repositories);
    nodes.push(...asRecords(repos.nodes));
    const pageInfo = asRecord(repos.pageInfo);
    after = pageInfo.hasNextPage === true ? asString(pageInfo.endCursor) : "";
    if (!after) break;
  }
  return nodes;
}

/** Organisations the token's user can administer (owns), not just joined. */
async function githubOwnedOrgs(token: string): Promise<string[]> {
  const { data } = await githubGraphql(
    token,
    `query { viewer { login organizations(first: 100) { nodes { login viewerCanAdminister } } } }`,
    {},
  );
  const viewer = asRecord(data.viewer);
  if (asString(viewer.login) !== USERNAME) return [];
  return asRecords(asRecord(viewer.organizations).nodes)
    .filter((org) => org.viewerCanAdminister === true)
    .map((org) => asString(org.login))
    .filter(Boolean);
}

async function importGithub(
  directus: PersonalDataDirectus,
  mode: SyncMode,
  source: DataSourceRow,
): Promise<ImportResult> {
  const token = requireEnv("GITHUB_ACCESS_TOKEN");
  const { data: userData } = await githubGraphql(
    token,
    `query($username: String!) { user(login: $username) { id createdAt } }`,
    { username: USERNAME },
  );
  const userObj = asRecord(userData.user);
  const userId = asString(userObj.id);
  const createdAt = asString(userObj.createdAt);
  if (!createdAt || !userId)
    throw new Error("Configured GitHub user was not found");

  const startYear = new Date(createdAt).getUTCFullYear();
  const currentYear = new Date().getUTCFullYear();
  const daily = new Map<string, number>();

  for (let year = startYear; year <= currentYear; year++) {
    const { data } = await githubGraphql(
      token,
      `query($username: String!, $from: DateTime!, $to: DateTime!) {
        user(login: $username) {
          contributionsCollection(from: $from, to: $to) {
            contributionCalendar {
              totalContributions
              weeks { contributionDays { date contributionCount } }
            }
          }
        }
      }`,
      {
        username: USERNAME,
        from: `${year}-01-01T00:00:00Z`,
        to: `${year}-12-31T23:59:59Z`,
      },
    );
    const calendar = asRecord(
      asRecord(
        asRecord(asRecord(data.user).contributionsCollection)
          .contributionCalendar,
      ),
    );
    for (const week of asRecords(calendar.weeks)) {
      for (const day of asRecords(week.contributionDays)) {
        const date = asString(day.date);
        const count = asNumber(day.contributionCount);
        if (date && count > 0) daily.set(date, count);
      }
    }
  }

  // Public repositories of the user and of the organisations they run
  // (getopenpost and the like), with their language byte breakdowns.
  const repoNodes = await githubRepos(
    token,
    `user(login: $login) { repositories(first: 100, after: $after, privacy: PUBLIC, ownerAffiliations: OWNER, orderBy: {field: PUSHED_AT, direction: DESC}) { ${GITHUB_REPO_PAGE} } }`,
    USERNAME,
  );
  for (const org of await githubOwnedOrgs(token)) {
    repoNodes.push(
      ...(await githubRepos(
        token,
        `organization(login: $login) { repositories(first: 100, after: $after, privacy: PUBLIC, orderBy: {field: PUSHED_AT, direction: DESC}) { ${GITHUB_REPO_PAGE} } }`,
        org,
      )),
    );
  }

  const repoRows: Array<JsonObject & { id: string }> = [];
  const repoOwners = new Map<string, string>();
  for (const repo of repoNodes) {
    const owner = asString(asRecord(repo.owner).login);
    const repoName = asString(repo.name);
    if (!owner || !repoName) continue;
    // Organisation repos carry their owner so names cannot clash with mine.
    const name = owner === USERNAME ? repoName : `${owner}/${repoName}`;
    repoOwners.set(name, owner);
    const languages: JsonObject = {};
    for (const edge of asRecords(asRecord(repo.languages).edges)) {
      const langName = asString(asRecord(edge.node).name);
      const size = asNumber(edge.size);
      if (langName && size > 0) languages[langName] = size;
    }
    repoRows.push({
      id: name,
      name,
      description: asString(repo.description) || null,
      primary_language: asString(asRecord(repo.primaryLanguage).name) || null,
      languages,
      stars: asNumber(repo.stargazerCount),
      forks: asNumber(repo.forkCount),
      is_fork: repo.isFork === true,
      is_archived: repo.isArchived === true,
      created_at: asString(repo.createdAt) || null,
      pushed_at: asString(repo.pushedAt) || null,
      url: asString(repo.url) || null,
    });
  }

  // Commits authored by rodrgds on public non-fork owned repos.
  const sinceCutoff =
    mode === "incremental" && source.cursor
      ? new Date(
          Math.max(0, new Date(source.cursor).getTime() - 24 * 60 * 60_000),
        ).toISOString()
      : null;

  const commitRows = new Map<string, JsonObject & { id: string }>();
  for (const repo of repoRows) {
    if (repo.is_fork === true) continue;
    const repoName = asString(repo.name);
    const owner = repoOwners.get(repoName) ?? USERNAME;
    const pushedAt = asString(repo.pushed_at);
    if (sinceCutoff && pushedAt && pushedAt < sinceCutoff) continue;
    const repoLang = asString(repo.primary_language) || null;

    let commitCursor: string | null = null;
    for (let page = 0; page < 15; page++) {
      const vars: JsonObject = {
        owner,
        name: repoName.slice(repoName.indexOf("/") + 1),
        authorId: userId,
        since: sinceCutoff,
        after: commitCursor,
      };
      const { data, errors } = await githubGraphql(
        token,
        `query($owner: String!, $name: String!, $authorId: ID!, $since: GitTimestamp, $after: String) {
          repository(owner: $owner, name: $name) {
            defaultBranchRef {
              target {
                ... on Commit {
                  history(first: 100, author: { id: $authorId }, since: $since, after: $after) {
                    pageInfo { hasNextPage endCursor }
                    nodes {
                      oid
                      committedDate
                      messageHeadline
                      additions
                      deletions
                      changedFilesIfAvailable
                    }
                  }
                }
              }
            }
          }
        }`,
        vars,
        true,
      );
      const history = asRecord(
        asRecord(asRecord(asRecord(data.repository).defaultBranchRef).target)
          .history,
      );
      for (const commit of asRecords(history.nodes)) {
        const sha = asString(commit.oid);
        const committedAt = asString(commit.committedDate);
        if (!sha || !committedAt) continue;
        commitRows.set(sha, {
          id: sha,
          repo: repoName,
          sha,
          committed_at: committedAt,
          message: asString(commit.messageHeadline) || null,
          additions: asNumber(commit.additions),
          deletions: asNumber(commit.deletions),
          changed_files: asNumber(commit.changedFilesIfAvailable),
          language: repoLang,
        });
      }
      // Huge/binary commits can fail GitHub's diff calculation (additions/deletions);
      // re-read the page without diff stats so we still keep those commits.
      if (errors.length > 0) {
        const fallback = await githubGraphql(
          token,
          `query($owner: String!, $name: String!, $authorId: ID!, $since: GitTimestamp, $after: String) {
            repository(owner: $owner, name: $name) {
              defaultBranchRef {
                target {
                  ... on Commit {
                    history(first: 100, author: { id: $authorId }, since: $since, after: $after) {
                      pageInfo { hasNextPage endCursor }
                      nodes {
                        oid
                        committedDate
                        messageHeadline
                        changedFilesIfAvailable
                      }
                    }
                  }
                }
              }
            }
          }`,
          vars,
          true,
        );
        const fbHistory = asRecord(
          asRecord(
            asRecord(asRecord(fallback.data.repository).defaultBranchRef)
              .target,
          ).history,
        );
        for (const commit of asRecords(fbHistory.nodes)) {
          const sha = asString(commit.oid);
          const committedAt = asString(commit.committedDate);
          if (!sha || !committedAt || commitRows.has(sha)) continue;
          commitRows.set(sha, {
            id: sha,
            repo: repoName,
            sha,
            committed_at: committedAt,
            message: asString(commit.messageHeadline) || null,
            additions: 0,
            deletions: 0,
            changed_files: asNumber(commit.changedFilesIfAvailable),
            language: repoLang,
          });
        }
      }
      const pageInfo = asRecord(history.pageInfo);
      if (pageInfo.hasNextPage !== true) break;
      commitCursor = asString(pageInfo.endCursor) || null;
      if (!commitCursor) break;
    }
  }

  const contribWritten = await writeContributions(directus, "github", daily);
  const repoResult = await directus.upsertMany("github_repos", repoRows);
  const commitResult = await directus.upsertMany(
    "github_commits",
    [...commitRows.values()],
    true,
  );

  // Remove any previously synced repo (and its commits) that is no longer
  // public or owned (e.g. made private or deleted on GitHub).
  if (repoRows.length > 0) {
    const publicNames = new Set(repoRows.map((row) => row.id));
    const storedRepos = await directus.readAll<JsonObject>("github_repos", {
      fields: ["id"],
    });
    const staleRepos = storedRepos
      .map((row) => asString(row.id))
      .filter((id) => id !== "" && !publicNames.has(id));
    if (staleRepos.length > 0) {
      const staleCommits = await directus.readAll<JsonObject>(
        "github_commits",
        {
          fields: ["id"],
          filter: { repo: { _in: staleRepos } },
        },
      );
      const staleCommitIds = staleCommits
        .map((row) => asString(row.id))
        .filter(Boolean);
      for (let i = 0; i < staleCommitIds.length; i += 100) {
        await directus.request("/items/github_commits", {
          method: "DELETE",
          body: JSON.stringify(staleCommitIds.slice(i, i + 100)),
        });
      }
      for (let i = 0; i < staleRepos.length; i += 100) {
        await directus.request("/items/github_repos", {
          method: "DELETE",
          body: JSON.stringify(staleRepos.slice(i, i + 100)),
        });
      }
    }
  }

  const written =
    contribWritten +
    repoResult.created +
    repoResult.updated +
    commitResult.created +
    commitResult.updated;

  return {
    source: "github",
    mode,
    seen: daily.size + repoRows.length + commitRows.size,
    written,
    cursor: new Date().toISOString(),
  };
}

async function importLeetcode(
  directus: PersonalDataDirectus,
  mode: SyncMode,
): Promise<ImportResult> {
  const response = await requestJson<JsonObject>(LEETCODE_GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": "rgo.pt personal data importer",
    },
    body: JSON.stringify({
      query: `query getUserProfile($username: String!) {
          matchedUser(username: $username) {
            submissionCalendar
          }
        }`,
      variables: { username: USERNAME },
    }),
  });
  const errors = asRecords(response.errors);
  if (errors.length > 0) {
    throw new Error(`LeetCode GraphQL error: ${asString(errors[0].message)}`);
  }
  const user = asRecord(asRecord(response.data).matchedUser);
  const rawCalendar = asString(user.submissionCalendar);
  if (!rawCalendar) throw new Error("LeetCode submission calendar is missing");

  const daily = new Map<string, number>();
  for (const [timestamp, rawCount] of Object.entries(
    parseJson(rawCalendar) ?? {},
  )) {
    const date = new Date(asNumber(timestamp) * 1_000)
      .toISOString()
      .slice(0, 10);
    const count = asNumber(rawCount);
    if (count > 0) daily.set(date, count);
  }
  const written = await writeContributions(directus, "leetcode", daily);
  return {
    source: "leetcode",
    mode,
    seen: daily.size,
    written,
    cursor: new Date().toISOString(),
  };
}

function hevyHeaders(apiKey: string): HeadersInit {
  return { Accept: "application/json", "api-key": apiKey };
}

async function readHevyPages(
  path: string,
  itemField: string,
  apiKey: string,
): Promise<JsonObject[]> {
  const items: JsonObject[] = [];
  let page = 1;
  let pageCount = 1;
  while (page <= pageCount) {
    const joiner = path.includes("?") ? "&" : "?";
    const response = await requestJson<JsonObject>(
      `${HEVY_API_ENDPOINT}${path}${joiner}page=${page}&pageSize=10`,
      { headers: hevyHeaders(apiKey) },
    );
    items.push(...asRecords(response[itemField]));
    pageCount = Math.max(1, asNumber(response.page_count));
    page += 1;
  }
  return items;
}

function normalizeWorkout(workout: JsonObject): JsonObject & { id: string } {
  const startTime = asString(workout.start_time) || null;
  const endTime = asString(workout.end_time) || null;
  const start = startTime ? new Date(startTime).getTime() : Number.NaN;
  const end = endTime ? new Date(endTime).getTime() : Number.NaN;
  return {
    id: asString(workout.id),
    title: asString(workout.title) || null,
    routine_id: asString(workout.routine_id) || null,
    description: asString(workout.description) || null,
    start_time: startTime,
    end_time: endTime,
    created_at: asString(workout.created_at) || null,
    updated_at: asString(workout.updated_at) || null,
    deleted_at: null,
    duration_minutes:
      Number.isFinite(start) && Number.isFinite(end) && end > start
        ? Math.round((end - start) / 60_000)
        : null,
    payload: workout,
  };
}

async function importHevy(
  directus: PersonalDataDirectus,
  mode: SyncMode,
  source: DataSourceRow,
): Promise<ImportResult> {
  const apiKey = requireEnv("HEVY_API_KEY");
  const folders = await readHevyPages(
    "/routine_folders",
    "routine_folders",
    apiKey,
  );
  const folderTitles = new Map(
    folders.map((folder) => [asNumber(folder.id), asString(folder.title)]),
  );
  const routines = await readHevyPages("/routines", "routines", apiKey);
  const routineRows = routines
    .filter((routine) => asString(routine.id))
    .map((routine) => ({
      id: asString(routine.id),
      title: asString(routine.title) || "Untitled routine",
      folder_id:
        routine.folder_id === null ? null : asNumber(routine.folder_id),
      folder_title:
        routine.folder_id === null
          ? null
          : (folderTitles.get(asNumber(routine.folder_id)) ?? null),
      updated_at: asString(routine.updated_at) || null,
      payload: routine,
    }));
  const routineResult = await directus.upsertMany("routines", routineRows);
  const storedRoutineIds = await directus.readAll<{ id: string }>("routines", {
    fields: ["id"],
  });
  const currentRoutineIds = new Set(routineRows.map((routine) => routine.id));
  const staleRoutines = storedRoutineIds.filter(
    (routine) => !currentRoutineIds.has(routine.id),
  );
  for (const staleRoutine of staleRoutines) {
    await directus.deleteOne("routines", staleRoutine.id);
  }

  const exerciseTemplates = await readHevyPages(
    "/exercise_templates",
    "exercise_templates",
    apiKey,
  );
  const exerciseTemplateRows = exerciseTemplates
    .filter((template) => asString(template.id))
    .map((template) => ({
      id: asString(template.id),
      title: asString(template.title) || "Untitled exercise",
      primary_muscle_group: asString(template.primary_muscle_group) || "other",
      secondary_muscle_groups: asStrings(template.secondary_muscle_groups),
      is_custom: template.is_custom === true,
    }));
  const exerciseTemplateResult = await directus.upsertMany(
    "exercise_templates",
    exerciseTemplateRows,
  );
  const storedExerciseTemplateIds = await directus.readAll<{ id: string }>(
    "exercise_templates",
    { fields: ["id"] },
  );
  const currentExerciseTemplateIds = new Set(
    exerciseTemplateRows.map((template) => template.id),
  );
  const staleExerciseTemplates = storedExerciseTemplateIds.filter(
    (template) => !currentExerciseTemplateIds.has(template.id),
  );
  for (const staleTemplate of staleExerciseTemplates) {
    await directus.deleteOne("exercise_templates", staleTemplate.id);
  }

  let workoutRows: Array<JsonObject & { id: string }> = [];
  let deletedRows: Array<JsonObject & { id: string }> = [];
  if (mode === "full" || !source.cursor) {
    const workouts = await readHevyPages("/workouts", "workouts", apiKey);
    workoutRows = workouts
      .map(normalizeWorkout)
      .filter((workout) => workout.id);

    const currentIds = new Set(workoutRows.map((workout) => workout.id));
    const stored = await directus.readAll<{
      id: string;
      deleted_at: string | null;
    }>("workouts", { fields: ["id", "deleted_at"] });
    const deletedAt = new Date().toISOString();
    deletedRows = stored
      .filter((workout) => !workout.deleted_at && !currentIds.has(workout.id))
      .map((workout) => ({ id: workout.id, deleted_at: deletedAt }));
  } else {
    const cursor = new Date(source.cursor).getTime();
    const since = new Date(
      Number.isFinite(cursor) ? cursor - 5 * 60_000 : 0,
    ).toISOString();
    const events = await readHevyPages(
      `/workouts/events?since=${encodeURIComponent(since)}`,
      "events",
      apiKey,
    );
    for (const event of events) {
      if (event.type === "updated") {
        const normalized = normalizeWorkout(asRecord(event.workout));
        if (normalized.id) workoutRows.push(normalized);
      } else if (event.type === "deleted") {
        const id = asString(event.id);
        if (id) {
          deletedRows.push({
            id,
            deleted_at: asString(event.deleted_at) || new Date().toISOString(),
          });
        }
      }
    }
  }

  const workoutResult = await directus.upsertMany("workouts", workoutRows);
  const deletedResult = await directus.upsertMany("workouts", deletedRows);

  const written =
    routineResult.created +
    routineResult.updated +
    staleRoutines.length +
    exerciseTemplateResult.created +
    exerciseTemplateResult.updated +
    staleExerciseTemplates.length +
    workoutResult.created +
    workoutResult.updated +
    deletedResult.created +
    deletedResult.updated;
  return {
    source: "hevy",
    mode,
    seen:
      routineRows.length +
      exerciseTemplateRows.length +
      workoutRows.length +
      deletedRows.length,
    written,
    cursor: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// ListenBrainz: every listen, from the public API (no key needed).

/**
 * Plays keep the id they had when Last.fm was the source, so the history
 * imported into ListenBrainz lands on the same rows instead of doubling them.
 */
function scrobbleId(
  uts: number,
  artist: string,
  track: string,
  album: string,
): string {
  return createHash("sha256")
    .update(["lastfm", uts, artist, track, album].join("\0"))
    .digest("hex");
}

/** ListenBrainz links a listen to MusicBrainz some minutes after it arrives. */
const LISTENBRAINZ_MAPPING_DELAY = 6 * 60 * 60;

function listenRow(listen: JsonObject): JsonObject & { id: string } {
  const uts = asNumber(listen.listened_at);
  const meta = asRecord(listen.track_metadata);
  const info = asRecord(meta.additional_info);
  const mapping = asRecord(meta.mbid_mapping);
  const artist = asString(meta.artist_name);
  const track = asString(meta.track_name);
  const album = asString(meta.release_name);
  const recording =
    asString(info.recording_mbid) || asString(mapping.recording_mbid);
  const coverRelease = asString(mapping.caa_release_mbid);
  const coverId = asNumber(mapping.caa_id);
  return {
    id: scrobbleId(uts, artist, track, album),
    source_id: asString(listen.recording_msid) || null,
    played_at: new Date(uts * 1_000).toISOString(),
    uts,
    artist,
    artist_mbid:
      asStrings(info.artist_mbids)[0] ??
      asStrings(mapping.artist_mbids)[0] ??
      null,
    track,
    track_mbid: recording || null,
    album: album || null,
    album_mbid:
      asString(info.release_mbid) || asString(mapping.release_mbid) || null,
    url:
      asString(info.origin_url) ||
      (recording ? `https://musicbrainz.org/recording/${recording}` : null),
    image_url:
      coverRelease && coverId
        ? `https://coverartarchive.org/release/${coverRelease}/${coverId}-250.jpg`
        : null,
  };
}

async function importListenbrainz(
  directus: PersonalDataDirectus,
  mode: SyncMode,
  source: DataSourceRow,
): Promise<ImportResult> {
  const user = requireEnv("LISTENBRAINZ_USERNAME");
  const since =
    mode === "incremental" && source.cursor
      ? Math.max(0, asNumber(source.cursor) - 24 * 60 * 60)
      : 0;
  const rows = new Map<string, JsonObject & { id: string }>();
  let newest = asNumber(source.cursor);
  let before: number | null = null;
  for (;;) {
    const url = new URL(
      `https://api.listenbrainz.org/1/user/${encodeURIComponent(user)}/listens`,
    );
    url.searchParams.set("count", "1000");
    if (before !== null) url.searchParams.set("max_ts", String(before));
    const response = await requestJson<JsonObject>(url);
    const listens = asRecords(asRecord(response.payload).listens);
    const times = listens.map((listen) => asNumber(listen.listened_at));
    for (const listen of listens) {
      const row = listenRow(listen);
      if (!row.artist || !row.track || asNumber(row.uts) <= since) continue;
      rows.set(row.id, row);
      newest = Math.max(newest, asNumber(row.uts));
    }
    const oldest = Math.min(...times);
    // max_ts is exclusive, so a second shared across two pages is read again.
    const next: number =
      oldest + 1 < (before ?? Infinity) ? oldest + 1 : oldest;
    if (listens.length === 0 || oldest <= since || next === before) break;
    before = next;
  }

  // Recent listens are written again until their MusicBrainz match settles;
  // older ones, including the imported Last.fm years, are left as they are.
  const settled = Date.now() / 1_000 - LISTENBRAINZ_MAPPING_DELAY;
  const all = [...rows.values()];
  const old = all.filter((row) => asNumber(row.uts) < settled);
  const recent = all.filter((row) => asNumber(row.uts) >= settled);
  const written = await directus.upsertMany("music_scrobbles", old, true);
  const refreshed = await directus.upsertMany("music_scrobbles", recent);
  return {
    source: "listenbrainz",
    mode,
    seen: all.length,
    written: written.created + refreshed.created + refreshed.updated,
    cursor: newest ? String(newest) : source.cursor,
  };
}

/** A calendar day in Porto, so a late-night post or episode lands on its day. */
function lisbonDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// ---------------------------------------------------------------------------
// WeTrakr: films and episodes, from the public profile (only the app key).

/** More plays than this on one day is a backfill (old titles logged at once). */
const WETRAKR_BACKFILL_DAY = 24;

function wetrakrHeaders(apiKey: string): HeadersInit {
  return {
    Accept: "application/json",
    "User-Agent": "rgo.pt/1.0 (+https://rgo.pt)",
    "wetrakr-api-key": apiKey,
    "wetrakr-api-version": "1",
  };
}

async function readWetrakrWatched(
  apiKey: string,
  userId: number,
  target: "movies" | "episodes",
): Promise<JsonObject[]> {
  const items: JsonObject[] = [];
  // The API serves at most 100 a page; stop at a short page.
  for (let page = 1; page <= 200; page++) {
    const url = new URL(
      `/users/${userId}/tracking/watched/${target}`,
      WETRAKR_API_ENDPOINT,
    );
    url.searchParams.set("limit", "100");
    url.searchParams.set("page", String(page));
    const rows = asRecords(
      await requestJson<JsonValue>(url, { headers: wetrakrHeaders(apiKey) }),
    );
    items.push(...rows);
    if (rows.length < 100) break;
  }
  return items;
}

const TMDB_POSTER = "https://image.tmdb.org/t/p/w342";

function yearOf(value: string): number | null {
  const year = Number(value.slice(0, 4));
  return Number.isInteger(year) && year > 1800 ? year : null;
}

/** One film or episode play as a `watch_history` row, plus its Porto day. */
function watchHistoryRow(
  item: JsonObject,
): (JsonObject & { id: string; day: string }) | null {
  const kind = asString(item.type);
  const id = asNumber(item.id);
  if ((kind !== "movie" && kind !== "episode") || !id) return null;
  const tracking = asRecord(item.user_tracking);
  const unknown = tracking.watched_at_unknown === true;
  const watchedAt = unknown ? "" : asString(item.watched_at);
  const show = asRecord(item.show);
  const season = asNumber(item.season_number) || null;
  const episode = asNumber(item.number) || null;
  const poster =
    asString(item.poster_path) || asString(item.season_poster_path);
  const code =
    season && episode
      ? `S${String(season).padStart(2, "0")}E${String(episode).padStart(2, "0")}`
      : "";
  return {
    id: `${kind}:${id}`,
    day: watchedAt ? lisbonDay(watchedAt) : "",
    kind,
    title: asString(item.title) || code || asString(show.title),
    show_title: asString(show.title) || null,
    season,
    episode,
    year: yearOf(asString(item.release_date) || asString(item.air_date)),
    watched_at: watchedAt || null,
    watched_at_unknown: unknown,
    plays: asNumber(item.watched_count) || 1,
    tmdb_id: asNumber(asRecord(item.ids).tmdb) || null,
    poster_url: poster ? `${TMDB_POSTER}${poster}` : null,
    rating: null,
  };
}

async function importWetrakr(
  directus: PersonalDataDirectus,
  mode: SyncMode,
): Promise<ImportResult> {
  const apiKey = requireEnv("WETRAKR_CLIENT_ID");
  const profile = await requestJson<JsonObject>(
    new URL(`/users/${USERNAME}`, WETRAKR_API_ENDPOINT),
    { headers: wetrakrHeaders(apiKey) },
  );
  const userId = asNumber(profile.id);
  if (!userId) throw new Error("Configured WeTrakr user was not found");

  const daily = new Map<string, number>();
  const history: Array<JsonObject & { id: string; day: string }> = [];
  for (const target of ["movies", "episodes"] as const) {
    for (const item of await readWetrakrWatched(apiKey, userId, target)) {
      const row = watchHistoryRow(item);
      if (!row) continue;
      history.push(row);
      if (row.watched_at_unknown || !row.day) continue;
      daily.set(row.day, (daily.get(row.day) ?? 0) + 1);
    }
  }
  const seen = history.length;
  const backfillDays = new Set(
    [...daily]
      .filter(([, plays]) => plays > WETRAKR_BACKFILL_DAY)
      .map(([day]) => day),
  );
  const historyWrites = await directus.upsertMany(
    "watch_history",
    history.map(({ day, ...row }) => ({
      ...row,
      is_backfill: backfillDays.has(day),
    })),
  );
  const written = historyWrites.created + historyWrites.updated;
  return {
    source: "wetrakr",
    mode,
    seen,
    written,
    cursor: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Bluesky: the short posts. OpenPost crossposts each one everywhere, and
// Bluesky's public feed needs no key.

function blueskyPostUrl(uri: string): string {
  const [, , did, , rkey] = uri.split("/");
  return did && rkey ? `https://bsky.app/profile/${did}/post/${rkey}` : "";
}

async function importBluesky(
  directus: PersonalDataDirectus,
  mode: SyncMode,
): Promise<ImportResult> {
  const rows: Array<JsonObject & { id: string }> = [];
  let cursor = "";
  // Incremental runs read the newest page; a full run walks the whole feed.
  const pages = mode === "full" ? 200 : 1;
  for (let page = 0; page < pages; page++) {
    const url = new URL(
      "/xrpc/app.bsky.feed.getAuthorFeed",
      BLUESKY_API_ENDPOINT,
    );
    url.searchParams.set("actor", BLUESKY_ACTOR);
    url.searchParams.set("limit", "100");
    url.searchParams.set("filter", "posts_and_author_threads");
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = asRecord(
      await requestJson<JsonValue>(url, {
        headers: { Accept: "application/json" },
      }),
    );
    for (const entry of asRecords(response.feed)) {
      // Reposts of other people's posts are not his words.
      if (isJsonObject(entry.reason ?? null)) continue;
      const post = asRecord(entry.post);
      const author = asRecord(post.author);
      if (asString(author.handle) !== BLUESKY_ACTOR) continue;
      const record = asRecord(post.record);
      const uri = asString(post.uri);
      const text = asString(record.text);
      if (!uri) continue;
      const embed = asRecord(post.embed);
      const media = asRecord(embed.media);
      const images = [
        ...asRecords(embed.images),
        ...asRecords(media.images),
      ].map((image) => ({
        thumb: asString(image.thumb),
        fullsize: asString(image.fullsize),
        alt: asString(image.alt),
      }));
      rows.push({
        id: uri,
        platform: "bluesky",
        text: text || "(no text)",
        published_at: asString(record.createdAt) || asString(post.indexedAt),
        url: blueskyPostUrl(uri),
        reply_to: asString(asRecord(asRecord(record.reply).parent).uri) || null,
        images: images.length > 0 ? images : null,
        likes: asNumber(post.likeCount),
        reposts: asNumber(post.repostCount),
        replies: asNumber(post.replyCount),
      });
    }
    cursor = asString(response.cursor);
    if (!cursor) break;
  }
  const result = await directus.upsertMany("thoughts", rows);
  return {
    source: "bluesky",
    mode,
    seen: rows.length,
    written: result.created + result.updated,
    cursor: new Date().toISOString(),
  };
}

async function importSource(
  sourceName: SyncSource,
  mode: SyncMode,
  directus: PersonalDataDirectus,
  source: DataSourceRow,
): Promise<ImportResult> {
  switch (sourceName) {
    case "github":
      return importGithub(directus, mode, source);
    case "hevy":
      return importHevy(directus, mode, source);
    case "leetcode":
      return importLeetcode(directus, mode);
    case "listenbrainz":
      return importListenbrainz(directus, mode, source);
    case "wetrakr":
      return importWetrakr(directus, mode);
    case "bluesky":
      return importBluesky(directus, mode);
  }
}

export async function syncPersonalDataSource(
  sourceName: SyncSource,
  requestedMode: SyncMode = "incremental",
): Promise<SyncResult> {
  const directus = getPersonalDataDirectus();
  const source = await directus.readOne<DataSourceRow>(
    "data_sources",
    sourceName,
  );
  if (!source) throw new Error(`Missing Directus source row: ${sourceName}`);

  const mode = !source.cursor ? "full" : requestedMode;
  const runId = randomUUID();
  const startedAt = new Date().toISOString();
  await directus.createMany("sync_runs", [
    {
      id: runId,
      source: sourceName,
      mode,
      status: "running",
      started_at: startedAt,
      finished_at: null,
      records_seen: 0,
      records_written: 0,
      cursor_before: source.cursor,
      cursor_after: null,
      error: null,
    },
  ]);
  await directus.updateOne("data_sources", sourceName, {
    status: "running",
    last_synced_at: startedAt,
    last_error: null,
  });

  try {
    const result = await importSource(sourceName, mode, directus, source);
    const finishedAt = new Date().toISOString();
    await directus.updateOne("sync_runs", runId, {
      status: "success",
      finished_at: finishedAt,
      records_seen: result.seen,
      records_written: result.written,
      cursor_after: result.cursor,
    });
    await directus.updateOne("data_sources", sourceName, {
      status: "healthy",
      cursor: result.cursor,
      state: result.state ?? source.state,
      last_success_at: finishedAt,
      last_error: null,
      records_synced: asNumber(source.records_synced) + result.written,
    });
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const finishedAt = new Date().toISOString();
    await directus.updateOne("sync_runs", runId, {
      status: "error",
      finished_at: finishedAt,
      error: message.slice(0, 4_000),
    });
    await directus.updateOne("data_sources", sourceName, {
      status: "error",
      last_error: message.slice(0, 4_000),
    });
    throw error;
  }
}

export async function syncAllPersonalData(
  mode: SyncMode = "incremental",
): Promise<SyncResult[]> {
  const results: SyncResult[] = [];
  for (const source of SYNC_SOURCES) {
    results.push(await syncPersonalDataSource(source, mode));
  }
  return results;
}

export function formatSyncResult(result: SyncResult): string {
  return `${SOURCE_LABELS[result.source]}: ${result.seen} seen, ${result.written} written (${result.mode})`;
}
