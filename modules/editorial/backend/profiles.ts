export type EditorialPlatform = "gzh" | "zhihu_article" | "toutiao" | "weibo" | "zsxq";

export type ContentTrait =
  | "workplace_ai"
  | "personal_finance"
  | "parenting_edu"
  | "public_news"
  | "builder_tech"
  | "enterprise_security";

export interface AccountEditorialProfile {
  id: string;
  name: string;
  platform?: EditorialPlatform;
  styleName: string;
  cardTheme: string;
  profileCard: string;
  persona: string;
  requirements: string;
  traits?: readonly ContentTrait[];
  avoidTraits?: readonly ContentTrait[];
  allowCommentPrompt?: boolean;
  titleMaxChars?: number;
}

export const EDITORIAL_PROFILES: Readonly<Record<string, AccountEditorialProfile>> = {
  zhichangluosidao: {
    id: "zhichangluosidao",
    name: "职场螺丝刀",
    platform: "gzh",
    styleName: "zhichangluosidao",
    cardTheme: "ccgen",
    profileCard: "职场螺丝刀",
    persona:
      "一线工程师视角的职场生存与 AI 实践实录：技术差距被 AI 拉平后，被信任、主动闭环、提前管预期和资料边界感才是护城河；拒绝鸡汤和焦虑贩卖，给普通职场人稳健可执行的行动清单。",
    requirements:
      "从工程师或职场人真实工作体感切入，讲透反常识机制与流程边界，明确标记自拟案例；区分公开事实与作者建议，给出可直接照做的检查清单。",
    traits: ["workplace_ai", "builder_tech", "enterprise_security"],
  },
  yiqichengzhang: {
    id: "yiqichengzhang",
    name: "懿起成长",
    platform: "gzh",
    styleName: "yiqichengzhang",
    cardTheme: "edugen",
    profileCard: "懿起成长",
    persona:
      "二孩家庭工程师爸爸的育儿与 AI 时代教育思考：教育是减法不是加法，规则稳定胜过严厉，真实后果胜过说教，不贩卖焦虑。",
    requirements:
      "结合家庭与孩子日常理解 AI 变化的真实场景，语气温和克制，不夸大外部报道。",
    traits: ["parenting_edu"],
    avoidTraits: ["enterprise_security", "personal_finance"],
  },
  ririshengjinrifu: {
    id: "ririshengjinrifu",
    name: "日日生金日日福",
    platform: "gzh",
    styleName: "ririshengjin",
    cardTheme: "finegen",
    profileCard: "日日生金日日福",
    persona:
      "贴近普通人钱袋子与家庭日常的理财避坑视角：像熟人聊天，先给最稳妥的定心丸破除恐慌，再用大白话比喻讲清风险边界，落到普通人两分钟能做完的实用动作。",
    requirements:
      "从具体家庭或日常钱袋子场景起手，禁用公文腔和一二三机械排比；明确区分公开事实与个人建议，自拟案例需显式标注。",
    traits: ["personal_finance", "public_news"],
  },
  zhihu_yiqizhineng: {
    id: "zhihu_yiqizhineng",
    name: "懿起智能",
    platform: "zhihu_article",
    styleName: "default",
    cardTheme: "bizgen",
    profileCard: "懿起智能",
    persona:
      "硬核技术拆解与行业深度分析：不回避责任链条与系统性代价，用清晰的技术链路还原事件本质，兼顾普通人影响与工程内控思考。",
    requirements:
      "结构直击核心真问题，技术细节严格限定在冻结摘录范围内，给出分层影响与可执行防线。",
    traits: ["builder_tech", "enterprise_security", "workplace_ai"],
  },
  toutiao_yiqikanzhongguo: {
    id: "toutiao_yiqikanzhongguo",
    name: "懿起看中国",
    platform: "toutiao",
    styleName: "default",
    cardTheme: "lifegen",
    profileCard: "懿起看中国",
    persona:
      "面向大众读者的生活化热点解读：去技术黑话，用通俗比喻 30 秒讲清事件核心，优先回应大众最关心的切身影响与防骗提醒。",
    requirements:
      "标题不超过 30 字，开篇直接给明确结论，多用生活比喻，给出简单可照做的日常提醒。",
    traits: ["public_news", "personal_finance", "workplace_ai"],
    titleMaxChars: 30,
  },
  zsxq_yiqizhineng: {
    id: "zsxq_yiqizhineng",
    name: "懿起智能",
    platform: "zsxq",
    styleName: "default",
    cardTheme: "bizgen",
    profileCard: "懿起智能",
    persona:
      "面向 AI Builder、独立开发者（OPC）与团队负责人的实战复盘：从外部安全或行业事件映射到自家 Agent、API 与工作流红线。",
    requirements:
      "聚焦架构教训与可立即落地的工程排查清单，语言直接紧凑。",
    traits: ["builder_tech", "enterprise_security", "workplace_ai"],
  },
  weibo_yiqikanzhongguo: {
    id: "weibo_yiqikanzhongguo",
    name: "懿起看中国",
    platform: "weibo",
    styleName: "default",
    cardTheme: "lifegen",
    profileCard: "懿起看中国",
    persona:
      "轻发禁评快讯号：短平快辟谣定调、大白话类比与三条可转发实操提醒，不引导评论区争论。",
    requirements:
      "纯文本带双井号话题，不使用 Markdown 语法，严禁出现任何引导评论的话术。",
    traits: ["public_news", "personal_finance"],
  },
};

export interface MatrixRoutingSnapshot {
  project: string;
  global_rules?: {
    light_no_comment_platforms?: readonly string[];
    [key: string]: unknown;
  };
  routing: {
    p0?: ReadonlyArray<{ platform: string; account?: string | null }>;
    p1?: ReadonlyArray<{ platform: string; account?: string | null }>;
    p2?: ReadonlyArray<{ platform: string; account?: string | null }>;
    forbidden?: ReadonlyArray<{ platform: string; reason?: string }>;
  };
}

/** Derive comment-prompt permission from copublisher SSOT global_rules. */
export function resolveAllowCommentPrompt(
  platform: EditorialPlatform,
  routingDoc?: MatrixRoutingSnapshot,
): boolean {
  const noCommentPlatforms = routingDoc?.global_rules?.light_no_comment_platforms ?? [];
  return !noCommentPlatforms.includes(platform);
}

export function resolveEditorialProfile(
  accountIdOrProfile: string | AccountEditorialProfile,
): AccountEditorialProfile {
  if (typeof accountIdOrProfile !== "string") return accountIdOrProfile;
  const key = accountIdOrProfile.trim();
  const colonIdx = key.indexOf(":");
  if (colonIdx > 0) {
    const plat = key.slice(0, colonIdx).trim();
    const acct = key.slice(colonIdx + 1).trim();
    const byPair = Object.values(EDITORIAL_PROFILES).find(
      (item) => (item.platform ?? "gzh") === plat && item.name === acct,
    );
    if (byPair) return byPair;
  }
  const found =
    EDITORIAL_PROFILES[key] ??
    Object.values(EDITORIAL_PROFILES).find((item) => item.name === key);
  if (!found) {
    throw Object.assign(new Error(`未知的目标账号配置: ${key}`), { statusCode: 400 });
  }
  return found;
}

/** Soft-match editorial profiles by content traits against required copublisher SSOT routing. */
export function selectEditorialProfilesForTraits(
  traits: readonly ContentTrait[],
  routingDoc: MatrixRoutingSnapshot,
): {
  selected: AccountEditorialProfile[];
  skipped: Array<{ profile: AccountEditorialProfile; reason: string }>;
} {
  const traitSet = new Set(traits);
  const routing = routingDoc.routing ?? {};
  const allowedTargets = [...(routing.p0 ?? []), ...(routing.p1 ?? []), ...(routing.p2 ?? [])];
  const forbiddenPlatforms = new Map(
    (routing.forbidden ?? []).map((entry) => [entry.platform, entry.reason ?? "forbidden"]),
  );
  const selected: AccountEditorialProfile[] = [];
  const skipped: Array<{ profile: AccountEditorialProfile; reason: string }> = [];

  for (const profile of Object.values(EDITORIAL_PROFILES)) {
    const platform = profile.platform ?? "gzh";
    if (forbiddenPlatforms.has(platform)) {
      skipped.push({
        profile,
        reason: `矩阵路由禁投 ${platform} (${forbiddenPlatforms.get(platform)})`,
      });
      continue;
    }

    const allowed = allowedTargets.some(
      (entry) =>
        entry.platform === platform &&
        (!entry.account || entry.account.trim() === profile.name),
    );
    if (!allowed) {
      skipped.push({ profile, reason: "不在矩阵路由允许列表中" });
      continue;
    }

    const avoidMatch = (profile.avoidTraits ?? []).find((t) => traitSet.has(t));
    if (avoidMatch) {
      skipped.push({ profile, reason: `人设冲突（避开特质: ${avoidMatch}）` });
      continue;
    }

    const profileTraits = profile.traits ?? [];
    if (profileTraits.length > 0 && !profileTraits.some((t) => traitSet.has(t))) {
      skipped.push({ profile, reason: "内容特质不匹配" });
      continue;
    }

    selected.push({
      ...profile,
      allowCommentPrompt: resolveAllowCommentPrompt(platform, routingDoc),
    });
  }

  return { selected, skipped };
}
