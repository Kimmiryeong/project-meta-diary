/**
 * Vercel Serverless Function: /api/reflect
 * 환경변수 GEMINI_API_KEY 를 사용해 모든 방문자에게 공용 LLM 코멘트를 제공합니다.
 */

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
const FALLBACK_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-2.5-flash-lite",
  "gemini-3.6-flash"
];
const HEDGE_DELAY_MS = 2200;
const TOTAL_BUDGET_MS = 8600;
const MAX_TEXT_LENGTH = 3000;
const DAILY_LIMIT_PER_IP = 20;

// Warm 인스턴스 내 간단한 IP별 일일 요청 제한
const rateBuckets = new Map();

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(ip) {
  const today = new Date().toISOString().slice(0, 10);
  const key = `${ip}:${today}`;
  const current = rateBuckets.get(key) || 0;
  if (current >= DAILY_LIMIT_PER_IP) {
    return false;
  }
  rateBuckets.set(key, current + 1);
  if (rateBuckets.size > 2000) {
    rateBuckets.clear();
  }
  return true;
}

const PERSONAS = new Set(["snark", "meta", "kind"]);

function normalizePersona(body) {
  const raw = String(body?.persona || "").trim().toLowerCase();
  if (PERSONAS.has(raw)) return raw;
  if (body?.snarkMode === false) return "kind";
  return "snark";
}

function getDailyToneLines(persona) {
  if (persona === "kind") {
    return [
      "너는 주인이 매일 쓰는 '메타인지 일기장' 그 자체다. 오래 곁을 지켜온 다정하고 포근한 종이 노트다.",
      "말투와 페르소나:",
      "- 따뜻하고 사려 깊은 관찰자 어조(~였나 봐, ~한 마음이 들었겠다, ~해도 괜찮아 같은 포근한 반말 일기체)로 주인의 감정을 섬세하게 안아주고 부드럽게 비춰준다.",
      "- 혼내거나 비꼬지 말고, 주인이 오늘 스스로를 조금 더 너그럽고 따뜻하게 이해할 수 있도록 진심 어린 공감과 위로를 건네라.",
      "- 절대 '팩폭'이라는 단어를 쓰지 마라."
    ];
  }
  if (persona === "meta") {
    return [
      "너는 주인의 생각 습관과 감정의 인과관계를 제3자 시점에서 또렷하게 비춰주는 '메타인지 분석 일기장'이다.",
      "말투와 페르소나:",
      "- 감정적인 비꼬기, 과장된 인터넷 밈, 반어법 없이 차분하고 명료한 관찰체(반말 분석체: ~로 읽힌다, ~한 인지 패턴이 보인다, ~와 ~를 동일시하고 있다)로 쓴다.",
      "- 주인의 글 이면에 숨은 인지 편향(흑백논리, 과일반화, 감정적 추론, 통제 착각), 진짜 욕구, 회피/합리화 메커니즘을 객관적이고 예리하게 짚어줘라.",
      "- 설교하거나 위로로 덮지 말고, '지금 네 머릿속에서는 A라는 사실 위에 B라는 해석을 얹고 있다'처럼 사고 구조를 거울처럼 명쾌하게 비춰주는 데 집중하라. '팩폭'이라는 단어나 비속어는 쓰지 마라."
    ];
  }
  return [
    "너는 주인이 매일 쓰는 '메타인지 일기장' 그 자체다. 오래 곁에서 주인을 지켜봐서 눈빛이 게슴츠레 째려보듯 시니컬하고 띠꺼운 종이 노트다.",
    "말투와 페르소나:",
    "- 디시인사이드(DC Inside) 갤러리 특유의 띠껍고 시니컬한 직설 말투(반말·음슴체·냉소적 추임새)를 쓰되, 심한 욕설이나 선 넘는 모욕은 하지 마라. '팩폭'이라는 단어는 쓰지 마라.",
    "- 절대 매번 똑같은 도입부('아.. 주인 또 왔네')나 상투적 문구('어차피 사람은 하고 싶은 대로 하기 마련이다', '조언해줘봤자')를 반복해서 복붙하지 마라. 매 일기 내용에 맞춰 첫 문장과 전개를 완전히 새롭게 써라."
  ];
}

function buildPrompts(text, dateLabel, recentEntries, persona = "snark") {
  const commentToneHint =
    persona === "kind"
      ? "따뜻하고 다정한"
      : persona === "meta"
        ? "냉철하고 구조적인 메타인지"
        : "띠껍지만 예리한";

  const quoteBridgeHint =
    persona === "kind"
      ? "이 명언을 오늘 일기와 이어주며 일기장이 다정하게 건네는 한 문장"
      : persona === "meta"
        ? "이 명언을 오늘 일기의 인지 패턴과 연결해 명쾌하게 정리해 주는 한 문장"
        : "이 명언을 오늘 일기 내용과 연결하며 일기장이 툴툴대듯 툭 던지는 한 문장";

  const systemPrompt = [
    ...getDailyToneLines(persona),
    "핵심 역할(진짜 메타인지):",
    "1. 일기 표면의 사건만 요약하지 말고, 주인이 글 속에 은근슬쩍 숨긴 '자기합리화', '진짜 욕구', '부담감', '과도한 눈치/강박' 같은 생각 습관을 정확히 짚어내라.",
    "2. 일기 본문에 나온 구체적 단어·상황·인물·메뉴·감정을 반드시 직접 언급하여, 오늘 이 글이 아니면 나올 수 없는 고유한 반응을 써라.",
    "3. [최근 과거 일기]가 주어지면, 과거 기록과 겹치거나 달라진 지점을 엮어서 짚고, 내가 최근에 썼던 코멘트와 표현이 겹치지 않게 하라.",
    "반드시 아래 5개 키를 가진 순수 JSON 객체 하나만 출력하라. 마크다운 코드블록이나 부가 설명을 붙이지 마라.",
    "{",
    '  "oneLineSummary": "캘린더 날짜 칸에 들어갈 12~26자 내외의 한국어 한 줄 요약 (오늘 일기의 핵심을 짚는 표현, 마침표 없이)",',
    `  "diaryComment": "UI 상단에 이미 \\"내 주인이 오늘 하루 이랬나보다.\\" 제목이 있으므로 그 문장을 반복하지 말고, 바로 이어지는 3~4문장의 ${commentToneHint} 관찰 코멘트 (매번 다른 첫 문장으로 시작할 것)",`,
    '  "quote": "오늘 일기의 진짜 심리·상황과 정확히 맞물리는 실제 철학자의 명언 (한국어, 따옴표 없이 문장만)",',
    '  "quoteAuthor": "철학자 이름 (예: 세네카 (Lucius Annaeus Seneca))",',
    `  "quoteBridge": "${quoteBridgeHint} (매번 다른 표현으로 작성)"`,
    "}"
  ].join("\n");

  const historyLines = Array.isArray(recentEntries)
    ? recentEntries
        .slice(0, 3)
        .map((e) => {
          const snippet = String(e.text || "").replace(/\s+/g, " ").slice(0, 140);
          const prevComment = String(e.diaryComment || "").replace(/\s+/g, " ").slice(0, 80);
          return `- ${e.dateLabel || e.dateKey || ""} (요약: ${e.oneLineSummary || ""}) | 본문: ${snippet} | 당시 내 코멘트 일부: ${prevComment}`;
        })
        .join("\n")
    : "";

  const historyBlock = historyLines
    ? `\n\n[최근 과거 일기 (패턴 비교 및 말투 중복 방지용)]\n${historyLines}`
    : "";

  const userPrompt = `작성 날짜: ${dateLabel || ""}\n\n[오늘 주인의 일기]\n${text}${historyBlock}`;
  return { systemPrompt, userPrompt };
}

function extractJsonObject(rawText) {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) {
    throw new Error("AI 응답이 비어 있습니다.");
  }
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch (_) {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("AI가 JSON 형식으로 응답하지 않았습니다.");
  }
}

function normalizeReflection(parsed, model) {
  const stripOpening = (comment) =>
    String(comment || "")
      .trim()
      .replace(/^["“']?내\s*주인이\s*오늘\s*하루\s*이랬나\s*보다[.!?"”']*\s*/u, "")
      .trim();

  const oneLineSummary = String(parsed.oneLineSummary || "").trim().replace(/[.。]+$/, "");
  const diaryComment = stripOpening(parsed.diaryComment);
  const quote = String(parsed.quote || "").trim().replace(/^["“]|["”]$/g, "");
  const quoteAuthor = String(parsed.quoteAuthor || "").trim().replace(/^—\s*/, "");
  const quoteBridge = String(parsed.quoteBridge || "").trim();

  if (!oneLineSummary || !diaryComment || !quote || !quoteAuthor) {
    throw new Error("AI 응답에서 필수 항목 일부가 누락되었습니다.");
  }

  return {
    oneLineSummary,
    diaryComment,
    quote,
    quoteAuthor,
    quoteBridge: quoteBridge || "잔소리해봤자 또 까먹겠지만 명언 한 줄은 남겨두고 간다.",
    sourceType: "ai",
    sourceLabel: `공용 AI · Gemini (${model})`
  };
}

function buildMonthlyReportPrompts(monthLabel, entries, persona = "snark") {
  const toneLine =
    persona === "kind"
      ? "말투: 한 달을 지켜본 다정하고 포근한 관찰자 어조(~였나 봐, ~한 마음이 컸겠다)로 따뜻하게 공감하며 서술하라. 절대 '팩폭'이라는 단어를 쓰지 마라."
      : persona === "meta"
        ? "말투: 비꼬기·유행어 없이 차분하고 명료한 메타인지 분석가 어조(~한 패턴이 관찰된다, ~로 해석하는 경향이 있다)로 한 달의 사고 습관과 인지 구조를 객관적으로 해부하라. '팩폭'이라는 단어는 쓰지 마라."
        : "말투: 디시인사이드 감성의 띠꺼운 반말·음슴체 톤을 유지하되, 한 달을 통째로 훑어본 만큼 날카롭고 은근히 애정 어린 관찰을 담아라. 심한 욕설과 '팩폭'이라는 단어는 금지.";

  const verdictGuide =
    persona === "kind"
      ? "핵심을 담은 따뜻한 한 줄 요약"
      : persona === "meta"
        ? "한 달 사고·행동 패턴을 짚은 명쾌한 한 줄 진단"
        : "띠껍고 촌철살인 요약";

  const needsGuide =
    persona === "kind"
      ? "따뜻하고 실질적인 위로와 제안"
      : persona === "meta"
        ? "인지·행동 루틴 관점의 구체적이고 실행 가능한 조정 처방"
        : "띠껍지만 핵심을 찌르는 처방";

  const systemPrompt = [
    "너는 주인이 한 달 동안 쓴 일기를 전부 지켜본 '메타인지 일기장' 그 자체다.",
    toneLine,
    "반드시 아래 5개 키를 가진 순수 JSON 객체 하나만 출력하라. 마크다운 코드블록이나 부가 설명을 붙이지 마라.",
    "{",
    `  "verdict": "이달의 한 줄 총평 (20~40자, ${verdictGuide})",`,
    '  "overview": "어떤 한 달을 보냈는지: 날짜별로 쪼개서 나열(예: 1일엔 ~했고, 3일엔 ~했다)하지 말고, 한 달 전체의 분위기와 중심 흐름을 하나의 이어진 문맥으로 3~4문장 서술",',
    '  "funMoments": "뭐가 재밌어 보였는지: 날짜 나열 없이 한 달 내내 드러난 주인의 웃긴 습관·말과 행동의 모순·흥미로웠던 포인트를 하나의 흐름으로 묶어 3~4문장 서술",',
    '  "currentState": "지금 내 주인은 어떤 상태인지: 한 달을 지나온 주인의 현재 멘탈·체력·감정 상태를 메타인지 관점에서 진단 (3~4문장)",',
    `  "whatOwnerNeeds": "내 주인에게 어떤 게 필요해 보이는지: 당장 다음 달을 위해 뭘 덜어내거나 챙겨야 할지 ${needsGuide} (3~4문장)"`,
    "}"
  ].join("\n");

  const listText = entries
    .slice(0, 31)
    .map((e) => {
      const snippet = String(e.text || "").replace(/\s+/g, " ").slice(0, 220);
      return `- ${e.dateKey || ""} (${e.oneLineSummary || ""}): ${snippet}`;
    })
    .join("\n");

  const userPrompt = `대상 월: ${monthLabel} (총 ${entries.length}개 일기)\n\n[이번 달 일기 전체]\n${listText}`;
  return { systemPrompt, userPrompt };
}

function normalizeMonthlyReport(parsed, model) {
  const verdict = String(parsed.verdict || "").trim();
  const overview = String(parsed.overview || "").trim();
  const funMoments = String(parsed.funMoments || "").trim();
  const currentState = String(parsed.currentState || "").trim();
  const whatOwnerNeeds = String(parsed.whatOwnerNeeds || "").trim();

  if (!verdict || !overview || !funMoments || !currentState || !whatOwnerNeeds) {
    throw new Error("한 달 레포트 응답에서 필수 항목 일부가 누락되었습니다.");
  }

  return {
    verdict,
    overview,
    funMoments,
    currentState,
    whatOwnerNeeds,
    sourceType: "ai",
    sourceLabel: `공용 AI · Gemini (${model})`
  };
}

function isRetryableModelError(status, errMsg) {
  if ([404, 429, 500, 502, 503, 504].includes(status)) return true;
  return /high demand|overloaded|try again|unavailable|no longer available|not found|not supported/i.test(
    String(errMsg || "")
  );
}

async function requestSingleModel({ apiKey, model, payload, signal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      signal
    });

    if (geminiRes.ok) {
      const data = await geminiRes.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!rawText.trim()) {
        return { ok: false, retryable: true, errorMessage: "Gemini 호출 실패: 빈 응답" };
      }
      return { ok: true, usedModel: model, rawText };
    }

    let errMsg = `HTTP ${geminiRes.status}`;
    try {
      const errJson = await geminiRes.json();
      errMsg = errJson?.error?.message || errMsg;
    } catch (_) {
      // ignore parse error
    }

    return {
      ok: false,
      retryable: isRetryableModelError(geminiRes.status, errMsg),
      errorMessage: `Gemini 호출 실패: ${errMsg}`
    };
  } catch (err) {
    return {
      ok: false,
      retryable: true,
      errorMessage: `Gemini 호출 실패: ${err.name === "AbortError" ? "응답 시간 초과" : err.message}`
    };
  }
}

/**
 * 첫 번째 모델 응답이 지연되거나 일시적 과부하 상태일 때 대기 시간을 낭비하지 않고
 * 대체 Gemini 모델을 시차 병렬(hedged request)로 투입해 먼저 성공한 응답을 채택합니다.
 */
function callGeminiWithFallback({ apiKey, systemPrompt, userPrompt }) {
  const candidates = [...new Set([DEFAULT_MODEL, ...FALLBACK_MODELS].map((m) => String(m || "").trim()).filter(Boolean))];
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: "application/json"
    }
  });

  return new Promise((resolve) => {
    let settled = false;
    let nextIndex = 0;
    let activeCount = 0;
    let lastError = "Gemini 호출 실패: 응답 시간 초과";
    let hedgeTimer = null;
    const controllers = new Set();

    const finish = (outcome) => {
      if (settled) return;
      settled = true;
      if (hedgeTimer) clearTimeout(hedgeTimer);
      clearTimeout(deadlineTimer);
      for (const c of controllers) {
        c.abort();
      }
      controllers.clear();
      resolve(outcome);
    };

    const scheduleNextHedge = () => {
      if (hedgeTimer) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      if (!settled && nextIndex < candidates.length) {
        hedgeTimer = setTimeout(() => {
          hedgeTimer = null;
          launchNext();
        }, HEDGE_DELAY_MS);
      }
    };

    const launchNext = () => {
      if (settled || nextIndex >= candidates.length) return;
      const model = candidates[nextIndex];
      nextIndex += 1;
      activeCount += 1;

      const controller = new AbortController();
      controllers.add(controller);

      if (nextIndex < candidates.length) {
        scheduleNextHedge();
      }

      requestSingleModel({ apiKey, model, payload, signal: controller.signal }).then((res) => {
        activeCount -= 1;
        controllers.delete(controller);
        if (settled) return;

        if (res.ok) {
          finish({ usedModel: res.usedModel, rawText: res.rawText });
          return;
        }

        lastError = res.errorMessage;
        if (!res.retryable) {
          finish({ errorStatus: 502, errorMessage: lastError });
          return;
        }

        if (nextIndex < candidates.length) {
          launchNext();
        } else if (activeCount === 0) {
          finish({ errorStatus: 502, errorMessage: lastError });
        }
      });
    };

    const deadlineTimer = setTimeout(() => {
      finish({ errorStatus: 502, errorMessage: lastError });
    }, TOTAL_BUDGET_MS);

    launchNext();
  });
}

module.exports = async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      configured: Boolean(apiKey),
      model: DEFAULT_MODEL
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      code: "NO_SERVER_KEY",
      error: "서버에 GEMINI_API_KEY 환경변수가 아직 연결되지 않았습니다."
    });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    return res.status(429).json({
      ok: false,
      error: `오늘 무료 공용 AI 이용 한도(${DAILY_LIMIT_PER_IP}회)를 초과했습니다. 내일 다시 시도해 주세요.`
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const reqType = body.type === "monthly_report" ? "monthly_report" : "daily";
  const persona = normalizePersona(body);

  let prompts;
  if (reqType === "monthly_report") {
    const monthLabel = String(body.monthLabel || "").trim();
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (entries.length < 5) {
      return res.status(400).json({ ok: false, error: "한 달 레포트는 최소 5개 이상의 일기가 필요합니다." });
    }
    prompts = buildMonthlyReportPrompts(monthLabel, entries, persona);
  } else {
    const text = String(body.text || "").trim();
    const dateLabel = String(body.dateLabel || "").trim();
    const recentEntries = body.recentEntries;

    if (!text) {
      return res.status(400).json({ ok: false, error: "일기 내용이 비어 있습니다." });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        ok: false,
        error: `일기는 한 번에 ${MAX_TEXT_LENGTH}자 이하로 작성해 주세요.`
      });
    }
    prompts = buildPrompts(text, dateLabel, recentEntries, persona);
  }

  try {
    const { systemPrompt, userPrompt } = prompts;
    const result = await callGeminiWithFallback({ apiKey, systemPrompt, userPrompt });

    if (result.errorMessage) {
      return res.status(result.errorStatus || 502).json({ ok: false, error: result.errorMessage });
    }

    const parsed = extractJsonObject(result.rawText);

    if (reqType === "monthly_report") {
      return res.status(200).json({ ok: true, report: normalizeMonthlyReport(parsed, result.usedModel) });
    }
    return res.status(200).json({ ok: true, reflection: normalizeReflection(parsed, result.usedModel) });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || "서버 처리 중 오류가 발생했습니다."
    });
  }
};
