import fs from "fs/promises";
import path from "path";
import { DEFAULT_STUDIO_DATA, StudioData } from "@/data/defaultData";

const GITHUB_OWNER = process.env.GITHUB_OWNER || "PrabhanjanJois";
const GITHUB_REPO = process.env.GITHUB_REPO || "storiesbyaravind";
const GITHUB_BRANCH = process.env.GITHUB_BRANCH || "main";
const STUDIO_DATA_REPO_PATH = "src/data/studioData.json";
const UPLOADS_REPO_DIR = "public/images/uploads";

interface GitHubContentsResponse {
  sha?: string;
  content?: string;
  encoding?: string;
  download_url?: string;
  message?: string;
}

function getGitHubHeaders(includeAuth = true): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "storiesbyaravind-cms",
  };
  if (includeAuth && process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

function getContentsApiUrl(repoFilePath: string): string {
  const encodedPath = repoFilePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodedPath}`;
}

export function isGitHubConfigured(): boolean {
  return Boolean(process.env.GITHUB_TOKEN);
}

/**
 * Reads the latest studioData.json from GitHub (for instant cross-browser sync),
 * falling back to local filesystem in dev or bundled DEFAULT_STUDIO_DATA.
 */
export async function fetchLiveStudioData(): Promise<{
  data: StudioData;
  source: "github" | "local" | "bundled";
}> {
  // 1. Try GitHub API directly when token is set (or public repo in production)
  if (process.env.GITHUB_TOKEN || process.env.NODE_ENV === "production") {
    try {
      const res = await fetch(
        `${getContentsApiUrl(STUDIO_DATA_REPO_PATH)}?ref=${encodeURIComponent(GITHUB_BRANCH)}`,
        {
          headers: getGitHubHeaders(true),
          cache: "no-store",
        }
      );

      if (res.ok) {
        const json = (await res.json()) as GitHubContentsResponse;
        if (json.content) {
          const decoded = Buffer.from(json.content.replace(/\n/g, ""), "base64").toString("utf8");
          const parsed = JSON.parse(decoded) as Partial<StudioData>;
          return {
            data: mergeWithDefaults(parsed),
            source: "github",
          };
        }
      }
    } catch (err) {
      console.error("[githubSync] Failed to read studioData.json from GitHub:", err);
    }
  }

  // 2. Local development fallback: read directly from disk
  if (process.env.NODE_ENV !== "production") {
    try {
      const localPath = path.join(process.cwd(), STUDIO_DATA_REPO_PATH);
      const raw = await fs.readFile(localPath, "utf8");
      const parsed = JSON.parse(raw) as Partial<StudioData>;
      return {
        data: mergeWithDefaults(parsed),
        source: "local",
      };
    } catch {
      // Ignore and use bundled fallback
    }
  }

  return {
    data: DEFAULT_STUDIO_DATA,
    source: "bundled",
  };
}

/**
 * Commits a UTF-8 or base64 file to GitHub with automatic SHA fetch & 1 retry on 409 conflict.
 */
async function commitFileToGitHub(
  repoFilePath: string,
  base64Content: string,
  commitMessage: string
): Promise<{ commitSha?: string }> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error(
      "GITHUB_TOKEN is not configured in Vercel Environment Variables. Please add GITHUB_TOKEN to save changes live."
    );
  }

  const url = getContentsApiUrl(repoFilePath);

  for (let attempt = 0; attempt < 2; attempt++) {
    let existingSha: string | undefined;

    const getRes = await fetch(`${url}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, {
      headers: getGitHubHeaders(true),
      cache: "no-store",
    });

    if (getRes.ok) {
      const existing = (await getRes.json()) as GitHubContentsResponse;
      existingSha = existing.sha;
    } else if (getRes.status !== 404) {
      const errBody = await getRes.text();
      throw new Error(`GitHub read error (${getRes.status}): ${errBody}`);
    }

    const putRes = await fetch(url, {
      method: "PUT",
      headers: {
        ...getGitHubHeaders(true),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: commitMessage,
        content: base64Content,
        branch: GITHUB_BRANCH,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    if (putRes.ok) {
      const result = await putRes.json();
      return { commitSha: result?.commit?.sha };
    }

    if (putRes.status === 409 && attempt === 0) {
      // Retry once if SHA changed concurrently
      continue;
    }

    const errText = await putRes.text();
    throw new Error(`GitHub write failed (${putRes.status}): ${errText}`);
  }

  throw new Error("GitHub write failed due to conflict. Please try saving again.");
}

/**
 * Persists studioData.json to GitHub (or local disk in development when GITHUB_TOKEN isn't set).
 */
export async function saveLiveStudioData(
  newData: StudioData,
  commitMessage = "Update studio content via Studio Manager CMS"
): Promise<{ savedTo: "github" | "local"; commitSha?: string }> {
  const normalized = mergeWithDefaults(newData);
  const serialized = JSON.stringify(normalized, null, 2) + "\n";

  if (process.env.GITHUB_TOKEN) {
    const base64 = Buffer.from(serialized, "utf8").toString("base64");
    const { commitSha } = await commitFileToGitHub(
      STUDIO_DATA_REPO_PATH,
      base64,
      commitMessage
    );
    return { savedTo: "github", commitSha };
  }

  if (process.env.NODE_ENV !== "production") {
    const localPath = path.join(process.cwd(), STUDIO_DATA_REPO_PATH);
    await fs.writeFile(localPath, serialized, "utf8");
    return { savedTo: "local" };
  }

  throw new Error(
    "GITHUB_TOKEN is missing on Vercel. Add GITHUB_TOKEN in Vercel Project Settings → Environment Variables, then redeploy."
  );
}

/**
 * Saves an uploaded image (base64 data URL) into public/images/uploads/<filename>
 * on GitHub (or local disk in dev) and returns the public URL `/api/media/<filename>`.
 */
export async function saveUploadedImage(dataUrl: string): Promise<{
  url: string;
  filename: string;
  savedTo: "github" | "local";
}> {
  const match = dataUrl.match(/^data:(image\/(jpeg|jpg|png|webp));base64,(.+)$/i);
  if (!match) {
    throw new Error("Unsupported image format. Please upload a JPG, PNG, or WebP image.");
  }

  const ext = match[2].toLowerCase() === "jpeg" ? "jpg" : match[2].toLowerCase();
  const base64Data = match[3];
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const filename = `cms-${Date.now()}-${randomSuffix}.${ext}`;
  const repoPath = `${UPLOADS_REPO_DIR}/${filename}`;

  if (process.env.GITHUB_TOKEN) {
    await commitFileToGitHub(
      repoPath,
      base64Data,
      `Upload studio photo ${filename} via CMS`
    );
    return {
      url: `/api/media/${filename}`,
      filename,
      savedTo: "github",
    };
  }

  if (process.env.NODE_ENV !== "production") {
    const localDir = path.join(process.cwd(), UPLOADS_REPO_DIR);
    await fs.mkdir(localDir, { recursive: true });
    await fs.writeFile(path.join(localDir, filename), Buffer.from(base64Data, "base64"));
    return {
      url: `/api/media/${filename}`,
      filename,
      savedTo: "local",
    };
  }

  throw new Error(
    "GITHUB_TOKEN is missing on Vercel. Add GITHUB_TOKEN in Vercel Project Settings → Environment Variables to upload photos."
  );
}

/**
 * Reads an uploaded image from local public/images/uploads first, or falls back
 * to fetching directly from GitHub (so newly uploaded photos load immediately even before Vercel finishes rebuilding).
 */
export async function fetchUploadedImage(filename: string): Promise<{
  buffer: Buffer;
  contentType: string;
} | null> {
  // Sanitize filename strictly to prevent path traversal
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return null;
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType =
    ext === ".png"
      ? "image/png"
      : ext === ".webp"
      ? "image/webp"
      : "image/jpeg";

  // 1. Fast path: file already bundled on disk in public/images/uploads
  try {
    const localPath = path.join(process.cwd(), UPLOADS_REPO_DIR, filename);
    const buffer = await fs.readFile(localPath);
    return { buffer, contentType };
  } catch {
    // Not in local deployment yet — fetch from GitHub
  }

  // 2. Fallback: fetch freshly committed image from GitHub
  try {
    const repoPath = `${UPLOADS_REPO_DIR}/${filename}`;
    const res = await fetch(
      `${getContentsApiUrl(repoPath)}?ref=${encodeURIComponent(GITHUB_BRANCH)}`,
      {
        headers: getGitHubHeaders(true),
        cache: "no-store",
      }
    );

    if (!res.ok) return null;
    const json = (await res.json()) as GitHubContentsResponse;
    if (json.content) {
      const buffer = Buffer.from(json.content.replace(/\n/g, ""), "base64");
      return { buffer, contentType };
    }
    if (json.download_url) {
      const rawRes = await fetch(json.download_url, {
        headers: getGitHubHeaders(true),
        cache: "no-store",
      });
      if (rawRes.ok) {
        const arr = await rawRes.arrayBuffer();
        return { buffer: Buffer.from(arr), contentType };
      }
    }
  } catch (err) {
    console.error("[githubSync] Failed to fetch uploaded image:", err);
  }

  return null;
}

export function mergeWithDefaults(parsed: Partial<StudioData>): StudioData {
  return {
    ...DEFAULT_STUDIO_DATA,
    ...parsed,
    heroSlides:
      parsed.heroSlides && parsed.heroSlides.length > 0
        ? parsed.heroSlides
        : DEFAULT_STUDIO_DATA.heroSlides,
    hampiLocations:
      parsed.hampiLocations && parsed.hampiLocations.length > 0
        ? parsed.hampiLocations
        : DEFAULT_STUDIO_DATA.hampiLocations,
    shootTypes:
      parsed.shootTypes && parsed.shootTypes.length > 0
        ? parsed.shootTypes
        : DEFAULT_STUDIO_DATA.shootTypes,
    featuredStories:
      parsed.featuredStories && parsed.featuredStories.length > 0
        ? parsed.featuredStories
        : DEFAULT_STUDIO_DATA.featuredStories,
    customServiceTags:
      parsed.customServiceTags && parsed.customServiceTags.length > 0
        ? parsed.customServiceTags
        : DEFAULT_STUDIO_DATA.customServiceTags,
    customEventTags:
      parsed.customEventTags && parsed.customEventTags.length > 0
        ? parsed.customEventTags
        : DEFAULT_STUDIO_DATA.customEventTags,
  };
}
