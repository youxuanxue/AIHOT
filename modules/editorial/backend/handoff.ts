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
}

export async function handoffMotherDraftToCopublisher(
  options: HandoffOptions,
): Promise<CopublisherPackSummary> {
  const profile = resolveEditorialProfile(options.account);
  if (options.materials && options.materials.length > 0) {
    checkDeterministicDraftGates(options.markdown, options.materials);
  }
  const baseUrl = (options.opsUrl ?? process.env.COPUBLISHER_OPS_URL ?? "http://127.0.0.1:8780")
    .trim()
    .replace(/\/$/, "");
  const token = (options.opsToken ?? process.env.COPUBLISHER_OPS_TOKEN ?? "").trim();

  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  };
  if (token) headers.authorization = `Bearer ${token}`;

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
