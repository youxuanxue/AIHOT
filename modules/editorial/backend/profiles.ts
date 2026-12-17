export interface AccountEditorialProfile {
  id: string;
  name: string;
  styleName: string;
  cardTheme: string;
  profileCard: string;
  persona: string;
  requirements: string;
}

export const EDITORIAL_PROFILES: Readonly<Record<string, AccountEditorialProfile>> = {
  zhichangluosidao: {
    id: "zhichangluosidao",
    name: "职场螺丝刀",
    styleName: "zhichangluosidao",
    cardTheme: "ccgen",
    profileCard: "职场螺丝刀",
    persona:
      "一线工程师视角的职场生存与 AI 实践实录：技术差距被 AI 拉平后，被信任、主动闭环、提前管预期和资料边界感才是护城河；拒绝鸡汤和焦虑贩卖，给普通职场人稳健可执行的行动清单。",
    requirements:
      "从普通职场人真实工作场景切入，明确标记自拟案例；区分公开事实与作者建议，给出可直接照做的检查清单。",
  },
  yiqichengzhang: {
    id: "yiqichengzhang",
    name: "懿起成长",
    styleName: "yiqichengzhang",
    cardTheme: "edugen",
    profileCard: "懿起成长",
    persona:
      "二孩家庭工程师爸爸的育儿与 AI 时代教育思考：教育是减法不是加法，规则稳定胜过严厉，真实后果胜过说教，不贩卖焦虑。",
    requirements:
      "结合家庭与孩子日常理解 AI 变化的真实场景，语气温和克制，不夸大外部报道。",
  },
};

export function resolveEditorialProfile(
  accountIdOrProfile: string | AccountEditorialProfile,
): AccountEditorialProfile {
  if (typeof accountIdOrProfile !== "string") return accountIdOrProfile;
  const key = accountIdOrProfile.trim();
  const found =
    EDITORIAL_PROFILES[key] ??
    Object.values(EDITORIAL_PROFILES).find((item) => item.name === key);
  if (!found) {
    throw Object.assign(new Error(`未知的目标账号配置: ${key}`), { statusCode: 400 });
  }
  return found;
}
