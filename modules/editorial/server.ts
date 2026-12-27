import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { actorOf, sessionPrincipal, type AdminPrincipal } from "@aihot/backend/admin/auth";
import { audit } from "@aihot/backend/audit";
import { defineServerModule } from "@aihot/backend/modules";
import { handoffMotherDraftToCopublisher } from "./backend/handoff.ts";
import { EDITORIAL_PROFILES, resolveEditorialProfile } from "./backend/profiles.ts";
import { QualityBlockedError, verifyMotherDraft, type FrozenMaterial } from "./backend/quality.ts";
import { generateVerifiedMotherDraft, loadFrozenMaterials } from "./backend/writer.ts";

const FrozenMaterialSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().min(1),
  excerpt: z.string().trim().min(1),
  url: z.string().trim().url(),
  aihotUrl: z.string().trim().url().optional(),
});

const GenerateDraftRequestSchema = z.object({
  account: z.string().trim().min(1),
  angle: z.string().trim().min(1),
  topic: z.string().trim().optional(),
  articleIds: z.array(z.string().trim().min(1)).optional(),
  materials: z.array(FrozenMaterialSchema).optional(),
  enforceRouting: z.boolean().optional(),
  project: z.string().trim().min(1).optional(),
});

const VerifyDraftRequestSchema = z.object({
  account: z.string().trim().min(1),
  angle: z.string().trim().min(1),
  topic: z.string().trim().optional(),
  markdown: z.string().trim().min(1),
  articleIds: z.array(z.string().trim().min(1)).optional(),
  materials: z.array(FrozenMaterialSchema).optional(),
  enforceRouting: z.boolean().optional(),
  project: z.string().trim().min(1).optional(),
});

const HandoffDraftRequestSchema = z.object({
  account: z.string().trim().min(1),
  markdown: z.string().trim().min(1),
  cardPolicy: z.enum(["none", "generate"]).optional(),
  packId: z.string().trim().min(1).optional(),
  digest: z.string().trim().optional(),
  author: z.string().trim().optional(),
  articleIds: z.array(z.string().trim().min(1)).optional(),
  materials: z.array(FrozenMaterialSchema).optional(),
  enforceRouting: z.boolean().optional(),
  project: z.string().trim().min(1).optional(),
});

function guarded(
  fn: (req: FastifyRequest, reply: FastifyReply, admin: AdminPrincipal) => Promise<unknown>,
) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    reply.header("Cache-Control", "no-store");
    const admin = await sessionPrincipal(req.headers.cookie);
    if (!admin) {
      return reply.code(401).send({ code: "unauthorized", detail: "Sign in to the admin first." });
    }
    if (req.method !== "GET" && req.method !== "HEAD" && req.headers["x-csrf-token"] !== admin.csrf) {
      return reply.code(403).send({ code: "forbidden", detail: "Missing or stale CSRF token." });
    }
    try {
      return await fn(req, reply, admin);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          code: "invalid_request",
          detail: error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; "),
        });
      }
      if (error instanceof QualityBlockedError) {
        return reply.code(422).send({
          code: "quality_blocked",
          detail: error.message,
          blockers: error.blockers,
        });
      }
      const status = (error as { statusCode?: number }).statusCode;
      if (status && status >= 400 && status < 600) {
        return reply.code(status).send({
          code: status === 404 ? "not_found" : "editorial_error",
          detail: (error as Error).message,
        });
      }
      req.log.error({ err: error }, "editorial admin error");
      return reply.code(500).send({ code: "internal_error", detail: "Editorial operation failed." });
    }
  };
}

async function resolveMaterials(input: {
  articleIds?: readonly string[];
  materials?: readonly FrozenMaterial[];
}): Promise<FrozenMaterial[]> {
  if (input.materials && input.materials.length > 0) return [...input.materials];
  return loadFrozenMaterials(input.articleIds ?? []);
}

export const EDITORIAL_SERVER_MODULE = defineServerModule({
  name: "editorial",
  models: {
    editorialWrite: {
      label: "母稿写作（按目标账号策略与确认角度从精选摘录生成 Markdown 母稿）",
      env: "EDITORIAL_WRITE_MODEL",
      purposes: ["editorial_write"],
    },
    editorialReview: {
      label: "事实核查（逐行核对母稿事实引用、百分比与原文链接边界）",
      env: "EDITORIAL_REVIEW_MODEL",
      purposes: ["editorial_review"],
    },
  },
  http(app: FastifyInstance) {
    app.get(
      "/api/admin/editorial/profiles",
      guarded(async () => ({ profiles: Object.values(EDITORIAL_PROFILES) })),
    );

    app.post(
      "/api/admin/editorial/drafts",
      guarded(async (req, _reply, admin) => {
        const parsed = GenerateDraftRequestSchema.parse(req.body ?? {});
        const out = await generateVerifiedMotherDraft(parsed);
        await audit(actorOf(admin), "editorial.draft.generated", "editorial", out.profile.id, null, {
          title: out.draft.title,
          materials: out.brief.materials.map((m) => m.id),
          score: out.draft.score,
        });
        return { profile: out.profile, draft: out.draft };
      }),
    );

    app.post(
      "/api/admin/editorial/drafts/verify",
      guarded(async (req) => {
        const parsed = VerifyDraftRequestSchema.parse(req.body ?? {});
        const profile = resolveEditorialProfile(parsed.account);
        const materials = await resolveMaterials(parsed);
        const draft = await verifyMotherDraft(
          {
            account: {
              id: profile.id,
              name: profile.name,
              persona: profile.persona,
              requirements: profile.requirements,
            },
            topic: parsed.topic?.trim() || materials[0]!.title,
            angle: parsed.angle,
            materials,
          },
          parsed.markdown,
        );
        return { profile, draft };
      }),
    );

    app.post(
      "/api/admin/editorial/drafts/handoff",
      guarded(async (req, _reply, admin) => {
        const parsed = HandoffDraftRequestSchema.parse(req.body ?? {});
        const materials =
          (parsed.materials && parsed.materials.length > 0) ||
          (parsed.articleIds && parsed.articleIds.length > 0)
            ? await resolveMaterials(parsed)
            : undefined;
        const pack = await handoffMotherDraftToCopublisher({
          markdown: parsed.markdown,
          account: parsed.account,
          materials,
          cardPolicy: parsed.cardPolicy,
          packId: parsed.packId,
          digest: parsed.digest,
          author: parsed.author,
          enforceRouting: parsed.enforceRouting ?? true,
          project: parsed.project,
        });
        await audit(actorOf(admin), "editorial.draft.handoff", "editorial", pack.pack_id, null, {
          account: parsed.account,
          html_sha256: pack.html_sha256,
          style_name: pack.style_name,
          cards: pack.managed_card_ids.length,
        });
        return { pack };
      }),
    );
  },
});
