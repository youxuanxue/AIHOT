import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import {
  buildCopublisherDistributionBundle,
  fetchCopublisherMatrixRouting,
  handoffMotherDraftToCopublisher,
  validateEditorialAccountAgainstRouting,
  type CopublisherProjectRouting,
} from "../backend/handoff.ts";
import {
  EDITORIAL_PROFILES,
  resolveEditorialProfile,
  selectEditorialProfilesForTraits,
} from "../backend/profiles.ts";
import {
  checkDeterministicDraftGates,
  evaluateStructuredReview,
  QualityBlockedError,
  reviewableLines,
  type AccountReview,
  type FrozenMaterial,
} from "../backend/quality.ts";

const FROZEN_MATERIALS: FrozenMaterial[] = [
  {
    id: "q6iqw9d95sqj5aocvmzip0qcp",
    title: "前 OpenAI 与 Anthropic 研究员宣誓指称两家公司为竞争放宽安全标准",
    excerpt:
      "四位州总检察长诉讼新公开的前研究员宣誓证词披露了两家公司在模型发布前的安全评审争议，其中提到内部评估时间被压缩了 40%。",
    url: "https://techcrunch.com/2026/12/16/safety-affidavits/",
    aihotUrl: "https://aihot.today/items/q6iqw9d95sqj5aocvmzip0qcp",
  },
];

const VALID_MOTHER_DRAFT = `# AI 工具使用清单：普通职场人先管好资料与权限

四位州总检察长诉讼新公开的前研究员宣誓证词，提到内部评估时间被压缩了 40%。对普通职场人而言，工具能力越强，日常使用的资料边界越要自己守住。

## 资料分级：哪些材料不能直接贴进外部窗口

- 未脱敏的客户合同与报价底表一律不进公有对话窗口
- 假设自拟示例中某部门把脱敏模板提效了 25%，前提也是不触碰保密原文

## 结果核验：把模型输出当成初稿而不是依据

- 带数字和日期的判断逐项回到原始出处核对

[AIHOT 精选](https://aihot.today/items/q6iqw9d95sqj5aocvmzip0qcp) · [TechCrunch 原文](https://techcrunch.com/2026/12/16/safety-affidavits/)
`;

function buildPassingReview(markdown: string): AccountReview {
  const lines = [...reviewableLines(markdown).entries()];
  return {
    score: 0.91,
    rationale: "紧扣职场螺丝刀人设，区分公开宣誓证词与作者使用建议。",
    blockers: [],
    warnings: [],
    paragraphs: lines.map(([line, text]) => {
      if (text.startsWith("# ")) {
        return { line, kind: "heading" as const, citations: [] };
      }
      if (text.includes("宣誓证词")) {
        return {
          line,
          kind: "fact" as const,
          citations: [
            {
              material_id: "q6iqw9d95sqj5aocvmzip0qcp",
              quote: "四位州总检察长诉讼新公开的前研究员宣誓证词",
            },
            {
              material_id: "q6iqw9d95sqj5aocvmzip0qcp",
              quote: "内部评估时间被压缩了 40%",
            },
          ],
        };
      }
      if (text.includes("假设自拟示例")) {
        return { line, kind: "example" as const, citations: [] };
      }
      if (text.startsWith("[AIHOT")) {
        return { line, kind: "link" as const, citations: [] };
      }
      if (text.startsWith("## ")) {
        return { line, kind: "heading" as const, citations: [] };
      }
      return { line, kind: "opinion" as const, citations: [] };
    }),
  };
}

test("deterministic gates verify structure, clean markdown, and full source links", () => {
  const passed = checkDeterministicDraftGates(VALID_MOTHER_DRAFT, FROZEN_MATERIALS);
  assert.equal(passed.title, "AI 工具使用清单：普通职场人先管好资料与权限");
  assert.deepEqual(passed.warnings, []);

  assert.throws(
    () => checkDeterministicDraftGates("缺少一级标题\n\n## 小节：说明\n正文", FROZEN_MATERIALS),
    QualityBlockedError,
  );
  assert.throws(
    () =>
      checkDeterministicDraftGates(
        "# 标题\n\n导语 <div>注入</div>\n\n## 小节：说明\n正文",
        FROZEN_MATERIALS,
      ),
    QualityBlockedError,
  );
  assert.throws(
    () =>
      checkDeterministicDraftGates(
        "# 标题\n\n导语\n\n## 小节：说明\n缺少结尾溯源链接",
        FROZEN_MATERIALS,
      ),
    /缺少原文溯源链接/,
  );
});

test("structured review verifies verbatim fact quotes and blocks ungrounded percentages", () => {
  const review = buildPassingReview(VALID_MOTHER_DRAFT);
  const verified = evaluateStructuredReview(VALID_MOTHER_DRAFT, FROZEN_MATERIALS, review);
  assert.equal(verified.score, 0.91);
  assert.equal(verified.evidence.length, 2);

  // Fabricated quote not present in frozen excerpt must block
  const tamperedQuote = structuredClone(review);
  const factRow = tamperedQuote.paragraphs.find((p) => p.kind === "fact")!;
  factRow.citations[0]!.quote = "法院已经作出终审判决";
  assert.throws(
    () => evaluateStructuredReview(VALID_MOTHER_DRAFT, FROZEN_MATERIALS, tamperedQuote),
    /引用与原始冻结摘录不符/,
  );

  // Ungrounded percentage in a non-example opinion line must block
  const ungroundedMd = VALID_MOTHER_DRAFT.replace(
    "带数字和日期的判断逐项回到原始出处核对",
    "据统计 85% 的企业已经全面禁用外部窗口",
  );
  const ungroundedReview = buildPassingReview(ungroundedMd);
  assert.throws(
    () => evaluateStructuredReview(ungroundedMd, FROZEN_MATERIALS, ungroundedReview),
    /百分比数字 85% 缺少原始摘录依据/,
  );
});

test("handoff posts verified mother-draft to copublisher normalize API", async () => {
  let receivedBody: Record<string, unknown> | null = null;
  let receivedAuth = "";
  const server = http.createServer((req, res) => {
    receivedAuth = req.headers.authorization ?? "";
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      receivedBody = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
      res.writeHead(201, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          pack: {
            pack_id: "article-pack-from-aihot",
            pack_type: "article-pack",
            title: "AI 工具使用清单：普通职场人先管好资料与权限",
            file_name: "article-pack-from-aihot.json",
            html_sha256: "a".repeat(64),
            style_name: "zhichangluosidao",
            managed_card_ids: ["csimg-123456abcdef"],
            warnings: [],
          },
        }),
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    const pack = await handoffMotherDraftToCopublisher({
      markdown: VALID_MOTHER_DRAFT,
      account: "职场螺丝刀",
      materials: FROZEN_MATERIALS,
      opsUrl: `http://127.0.0.1:${port}`,
      opsToken: "test-secret",
    });
    assert.equal(pack.pack_id, "article-pack-from-aihot");
    assert.equal(pack.style_name, "zhichangluosidao");
    assert.equal(receivedAuth, "Bearer test-secret");
    assert.equal(receivedBody?.["source"], "aihot");
    assert.equal(receivedBody?.["card_theme"], "ccgen");
    assert.equal(receivedBody?.["profile_card"], "职场螺丝刀");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("handoff enforces copublisher matrix routing when enforceRouting is enabled", async () => {
  let postCount = 0;
  let routingMode: "ok" | "html" | "nullRouting" = "ok";
  const server = http.createServer((req, res) => {
    if (req.method === "GET" && req.url?.startsWith("/api/matrix-routing")) {
      if (routingMode === "html") {
        res.writeHead(502, { "content-type": "text/html" });
        res.end("<html><body>Bad Gateway</body></html>");
        return;
      }
      if (routingMode === "nullRouting") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ project: "aihot", routing: null }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          project: "aihot",
          version: "v3.1",
          routing: {
            p0: [{ platform: "gzh", account: "职场螺丝刀", media_types: ["article"] }],
            p1: [],
            p2: [],
            forbidden: [],
          },
        }),
      );
      return;
    }

    if (req.method === "POST" && req.url === "/api/packs/normalize") {
      postCount += 1;
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        res.writeHead(201, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            pack: {
              pack_id: "aihot-test-2",
              pack_type: "article-pack",
              title: "测试稿",
              file_name: "aihot-test-2.html",
              html_sha256: "def456",
              style_name: "tech-editorial",
              managed_card_ids: [],
              warnings: [],
            },
          }),
        );
      });
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const { port } = server.address() as AddressInfo;
  const opsUrl = `http://127.0.0.1:${port}`;

  try {
    const allowedSummary = await handoffMotherDraftToCopublisher({
      markdown: "# 测试标题\n\n正文内容。\n",
      account: "zhichangluosidao",
      opsUrl,
      enforceRouting: true,
    });
    assert.equal(allowedSummary.pack_id, "aihot-test-2");
    assert.equal(postCount, 1);

    await assert.rejects(
      () =>
        handoffMotherDraftToCopublisher({
          markdown: "# 测试标题\n\n正文内容。\n",
          account: "yiqichengzhang",
          opsUrl,
          enforceRouting: true,
        }),
      /仅允许账号/,
    );
    assert.equal(postCount, 1);

    routingMode = "html";
    await assert.rejects(
      () => fetchCopublisherMatrixRouting({ project: "aihot", opsUrl }),
      (err: unknown) =>
        err instanceof Error &&
        /non-JSON/i.test(err.message) &&
        (err as Error & { statusCode?: number }).statusCode === 502,
    );

    routingMode = "nullRouting";
    await assert.rejects(
      () => fetchCopublisherMatrixRouting({ project: "aihot", opsUrl }),
      (err: unknown) =>
        err instanceof Error &&
        /invalid payload/i.test(err.message) &&
        (err as Error & { statusCode?: number }).statusCode === 502,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("trait-based planning selects matching channels, skips conflicting personas, and derives no-comment from SSOT", () => {
  const routingDoc: CopublisherProjectRouting = {
    project: "aihot",
    version: "v3.1",
    global_rules: {
      light_no_comment_platforms: ["weibo", "twitter", "qq_qzone", "telegram"],
    },
    routing: {
      p0: [
        { platform: "gzh", account: "职场螺丝刀" },
        { platform: "zhihu_article", account: "懿起智能" },
        { platform: "toutiao", account: "懿起看中国" },
      ],
      p1: [
        { platform: "gzh", account: "懿起成长" },
        { platform: "gzh", account: "日日生金日日福" },
        { platform: "zsxq", account: "懿起智能" },
      ],
      p2: [{ platform: "weibo", account: "懿起看中国" }],
      forbidden: [{ platform: "douyin", reason: "禁投纯 AI 热点" }],
    },
  };
  const plan = selectEditorialProfilesForTraits(
    ["enterprise_security", "personal_finance", "workplace_ai"],
    routingDoc,
  );
  const selectedIds = plan.selected.map((p) => p.id);
  assert.deepEqual(selectedIds, [
    "zhichangluosidao",
    "ririshengjinrifu",
    "zhihu_yiqizhineng",
    "toutiao_yiqikanzhongguo",
    "zsxq_yiqizhineng",
    "weibo_yiqikanzhongguo",
  ]);
  const selectedWeibo = plan.selected.find((p) => p.id === "weibo_yiqikanzhongguo");
  assert.equal(selectedWeibo?.allowCommentPrompt, false);
  assert.equal(EDITORIAL_PROFILES.weibo_yiqikanzhongguo?.allowCommentPrompt, undefined);

  const skippedYiqichengzhang = plan.skipped.find((s) => s.profile.id === "yiqichengzhang");
  assert.ok(skippedYiqichengzhang);
  assert.match(skippedYiqichengzhang.reason, /人设冲突/);

  assert.equal(resolveEditorialProfile("zhihu_article:懿起智能").id, "zhihu_yiqizhineng");
  assert.equal(resolveEditorialProfile("zsxq:懿起智能").id, "zsxq_yiqizhineng");
});

test("deterministic gates enforce channel titleMaxChars, disallow comment prompts on P2, and warn on AI cliches", () => {
  assert.throws(
    () =>
      checkDeterministicDraftGates(VALID_MOTHER_DRAFT, FROZEN_MATERIALS, {
        titleMaxChars: 20,
      }),
    /超过渠道上限 20 字/,
  );

  const withCommentPrompt = VALID_MOTHER_DRAFT.replace(
    "带数字和日期的判断逐项回到原始出处核对",
    "欢迎留言在评论区聊聊你的看法",
  );
  assert.throws(
    () =>
      checkDeterministicDraftGates(withCommentPrompt, FROZEN_MATERIALS, {
        allowCommentPrompt: false,
      }),
    /禁止出现引导评论区互动的话术/,
  );

  const withCliche = VALID_MOTHER_DRAFT.replace(
    "带数字和日期的判断逐项回到原始出处核对",
    "值得注意的是，带数字和日期的判断逐项回到原始出处核对",
  );
  const checked = checkDeterministicDraftGates(withCliche, FROZEN_MATERIALS);
  assert.ok(checked.warnings.some((w) => w.includes("值得注意的是")));
});

test("multi-platform routing validation and distribution bundle builder enforce SSOT boundaries", () => {
  const routingDoc: CopublisherProjectRouting = {
    project: "aihot",
    version: "v3.1",
    routing: {
      p0: [
        { platform: "gzh", account: "职场螺丝刀" },
        { platform: "toutiao", account: "懿起看中国" },
      ],
      p1: [{ platform: "gzh", account: "日日生金日日福" }],
      p2: [{ platform: "weibo", account: "懿起看中国" }],
      forbidden: [{ platform: "douyin", reason: "禁投纯 AI 热点" }],
    },
  };

  validateEditorialAccountAgainstRouting(routingDoc, "懿起看中国", "toutiao");
  assert.throws(
    () => validateEditorialAccountAgainstRouting(routingDoc, "懿起好物剧", "douyin"),
    /禁止投放 douyin/,
  );

  const bundle = buildCopublisherDistributionBundle({
    batchId: "aihot-20261228-test",
    title: "测试批次",
    routingDoc,
    items: [
      {
        account: "ririshengjinrifu",
        title: "测试公众号标题",
        htmlPath: "/tmp/test.html",
        cover: "/tmp/cover.png",
      },
      {
        account: "toutiao_yiqikanzhongguo",
        title: "测试头条标题",
        markdownPath: "/tmp/toutiao.md",
        headless: true,
      },
    ],
  });
  assert.equal(bundle.project, "aihot");
  assert.equal(bundle.targets.length, 2);
  assert.equal(bundle.targets[0]?.platform, "gzh");
  assert.equal(bundle.targets[0]?.account, "日日生金日日福");
  assert.equal(bundle.targets[1]?.platform, "toutiao");
  assert.equal(bundle.targets[1]?.account, "懿起看中国");
});

test("handoff rejects non-gzh single-pack handoff without target=matrix and enforces SSOT no-comment dynamically", async () => {
  await assert.rejects(
    () =>
      handoffMotherDraftToCopublisher({
        markdown: VALID_MOTHER_DRAFT,
        account: "weibo_yiqikanzhongguo",
        materials: FROZEN_MATERIALS,
        opsUrl: "http://127.0.0.1:1",
      }),
    /非公众号平台 weibo 不支持单独打包/,
  );

  let normalizeCalled = 0;
  const server = http.createServer((req, res) => {
    if (req.method === "GET" && req.url?.startsWith("/api/matrix-routing")) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          project: "aihot",
          version: "v3.1",
          global_rules: { light_no_comment_platforms: ["weibo"] },
          routing: {
            p2: [{ platform: "weibo", account: "懿起看中国" }],
          },
        }),
      );
      return;
    }
    if (req.method === "POST" && req.url === "/api/packs/normalize") {
      normalizeCalled += 1;
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ pack: { pack_id: "x" } }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    const withCommentPrompt = VALID_MOTHER_DRAFT.replace(
      "带数字和日期的判断逐项回到原始出处核对",
      "欢迎留言在评论区聊聊你的看法",
    );
    await assert.rejects(
      () =>
        handoffMotherDraftToCopublisher({
          markdown: withCommentPrompt,
          account: "weibo_yiqikanzhongguo",
          target: "matrix",
          materials: FROZEN_MATERIALS,
          enforceRouting: true,
          opsUrl: `http://127.0.0.1:${port}`,
        }),
      /禁止出现引导评论区互动的话术/,
    );
    assert.equal(normalizeCalled, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
