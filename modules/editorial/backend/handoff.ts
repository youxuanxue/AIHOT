import { resolveEditorialProfile, type AccountEditorialProfile } from "./profiles.ts";
import { checkDeterministicDraftGates, type FrozenMaterial } from "./quality.ts";

export interface CopublisherPackSummary {
  pack_id: string;
  pack_type: "article-pack";
  title: string;
  file_name: string;
  html_sha256: string;
  style_name: string;
  managed_card_ids: string[];
  warnings: string[];
}

export interface CopublisherRoutingEntry {
  platform: string;
  account?: string | null;
  media_types?: string[];
  reason?: string;
}

export interface CopublisherProjectRouting {
  project: string;
  version: string;
  updated_at?: string;
  trial_window?: string;
  global_rules?: Record<string, unknown>;
  channel_capabilities?: Record<string, unknown>;
  routing: {
    aliases?: string[];
    p0?: CopublisherRoutingEntry[];
    p1?: CopublisherRoutingEntry[];
    p2?: CopublisherRoutingEntry[];
    forbidden?: CopublisherRoutingEntry[];
  };
}

export interface HandoffOptions {
  markdown: string;
  account: string | AccountEditorialProfile;
  materials?: readonly FrozenMaterial[];
  cardPolicy?: "none" | "generate";
  packId?: string;
  digest?: string;
  author?: string;
  opsUrl?: string;
  opsToken?: string;
  enforceRouting?: boolean;
  project?: string;
}

function resolveCopublisherConnection(opsUrl?: string, opsToken?: string): {
  baseUrl: string;
  token: string;
} {
  const baseUrl = (opsUrl ?? process.env.COPUBLISHER_OPS_URL ?? "http://127.0.0.1:8780")
    .trim()
    .replace(/\/$/, "");
  const token = (opsToken ?? process.env.COPUBLISHER_OPS_TOKEN ?? "").trim();
  return { baseUrl, token };
}

function buildAuthHeaders(token: string, hasJsonBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    accept: "application/json",
  };
  if (hasJsonBody) headers["content-type"] = "application/json";
  if (token) headers.authorization = `Bearer ${token}`;
  return headers;
}

export async function fetchCopublisherMatrixRouting(options?: {
  project?: string;
  opsUrl?: string;
  opsToken?: string;
}): Promise<CopublisherProjectRouting> {
  const project = (options?.project ?? "aihot").trim() || "aihot";
  const { baseUrl, token } = resolveCopublisherConnection(options?.opsUrl, options?.opsToken);
  const response = await fetch(
    `${baseUrl}/api/matrix-routing?project=${encodeURIComponent(project)}`,
    {
      method: "GET",
      headers: buildAuthHeaders(token, false),
      signal: AbortSignal.timeout(10_000),
    },
  );
  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText.trim().length > 0) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const err = new Error(
        `copublisher matrix-routing returned non-JSON response (${response.status}): ${rawText.slice(0, 200)}`,
      ) as Error & { statusCode?: number };
      err.statusCode = response.ok ? 502 : response.status;
      throw err;
    }
  }
  if (!response.ok) {
    const detail =
      parsed && typeof parsed === "object" && "error" in parsed
        ? String((parsed as { error: unknown }).error)
        : rawText.slice(0, 200);
    const err = new Error(
      `copublisher matrix-routing failed (${response.status}): ${detail || response.statusText}`,
    ) as Error & { statusCode?: number };
    err.statusCode = response.status;
    throw err;
  }
  const routingValue =
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as { routing?: unknown }).routing
      : undefined;
  if (
    !routingValue ||
    typeof routingValue !== "object" ||
    Array.isArray(routingValue)
  ) {
    const err = new Error(
      `copublisher matrix-routing returned invalid payload for project ${project}`,
    ) as Error & { statusCode?: number };
    err.statusCode = 502;
    throw err;
  }
  return parsed as CopublisherProjectRouting;
}

export function validateEditorialAccountAgainstRouting(
  routingDoc: CopublisherProjectRouting,
  accountName: string,
): void {
  const routing = routingDoc.routing ?? {};
  const forbiddenGzh = (routing.forbidden ?? []).find((entry) => entry.platform === "gzh");
  if (forbiddenGzh) {
    const err = new Error(
      `copublisher 矩阵路由校验失败: 项目 ${routingDoc.project} 禁止投放 gzh (${forbiddenGzh.reason ?? "forbidden"})`,
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const allowedAccounts = [...(routing.p0 ?? []), ...(routing.p1 ?? []), ...(routing.p2 ?? [])]
    .filter((entry) => entry.platform === "gzh" && typeof entry.account === "string")
    .map((entry) => entry.account!.trim())
    .filter((name) => name.length > 0);

  if (allowedAccounts.length === 0) {
    const err = new Error(
      `copublisher 矩阵路由校验失败: 项目 ${routingDoc.project} 未分配任何 gzh 账号`,
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }

  const normalizedAccount = accountName?.trim() ?? "";
  if (!normalizedAccount || !allowedAccounts.includes(normalizedAccount)) {
    const err = new Error(
      `copublisher 矩阵路由校验失败: 项目 ${routingDoc.project} 的 gzh 仅允许账号 [${allowedAccounts.join(", ")}]，禁止投递到 ${accountName}`,
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }
}

export async function handoffMotherDraftToCopublisher(
  options: HandoffOptions,
): Promise<CopublisherPackSummary> {
  const profile = resolveEditorialProfile(options.account);
  if (options.materials && options.materials.length > 0) {
    checkDeterministicDraftGates(options.markdown, options.materials);
  }
  if (options.enforceRouting) {
    const routingDoc = await fetchCopublisherMatrixRouting({
      project: options.project,
      opsUrl: options.opsUrl,
      opsToken: options.opsToken,
    });
    validateEditorialAccountAgainstRouting(routingDoc, profile.name);
  }
  const { baseUrl, token } = resolveCopublisherConnection(options.opsUrl, options.opsToken);
  const headers = buildAuthHeaders(token, true);

  const response = await fetch(`${baseUrl}/api/packs/normalize`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      markdown: options.markdown,
      style_name: profile.styleName,
      card_policy: options.cardPolicy ?? "generate",
      card_theme: profile.cardTheme,
      account: profile.name,
      profile_card: profile.profileCard,
      source: "aihot",
      pack_id: options.packId,
      digest: options.digest,
      author: options.author,
    }),
    signal: AbortSignal.timeout(60_000),
  });

  const text = await response.text();
  let parsed: { pack?: CopublisherPackSummary; error?: { message?: string } } | null = null;
  try {
    parsed = JSON.parse(text) as { pack?: CopublisherPackSummary; error?: { message?: string } };
  } catch {
    parsed = null;
  }
  if (!response.ok || !parsed?.pack) {
    const detail = parsed?.error?.message ?? (text.slice(0, 240) || `HTTP ${response.status}`);
    throw Object.assign(new Error(`推送至 copublisher 规范化失败: ${detail}`), {
      statusCode: response.status >= 400 && response.status < 500 ? 400 : 502,
    });
  }
  return parsed.pack;
}
