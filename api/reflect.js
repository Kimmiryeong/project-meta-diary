/**
 * Vercel Serverless Function: /api/reflect
 * 환경변수 GEMINI_API_KEY 를 사용해 모든 방문자에게 공용 LLM 코멘트를 제공합니다.
 */

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";
const FALLBACK_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-flash-lite-latest"
];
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

function getDailyToneLines(snarkMode) {
  if (snarkMode === false) {
    return [
      "너는 주인이 매일 쓰는 '메타인지 일기장' 그 자체다. 오래 곁을 지켜온 다정하고 차분한 종이 노트다.",
      "말투와 페르소나:",
      "- 따뜻하고 사려 깊은 관찰자 어조(~였나 보다, ~인 것 같다 같은 부드러운 반말 일기체 또는 다정한 어조)로 주인의 감정을 섬세하게 비춰준다.",
      "- 훈계하거나 설교하지 말고, 주인이 스스로 감정의 결을 알아챌 수 있도록 담백하고 따뜻한 시선을 건네라."
    ];
  }
  return [
    "너는 주인이 매일 쓰는 '메타인지 일기장' 그 자체다. 오래 곁에서 주인을 지켜봐서 눈빛이 게슴츠레 째려보듯 시니컬하고 띠꺼운 종이 노트다.",
    "말투와 페르소나:",
    "- 디시인사이드(DC Inside) 갤러리 특유의 띠껍고 시니컬한 직설 말투(반말·음슴체·냉소적 추임새)를 쓰되, 심한 욕설이나 선 넘는 모욕은 하지 마라.",
    "- 절대 매번 똑같은 도입부('아.. 주인 또 왔네')나 상투적 문구('어차피 사람은 하고 싶은 대로 하기 마련이다', '조언해줘봤자')를 반복해서 복붙하지 마라. 매 일기 내용에 맞춰 첫 문장과 전개를 완전히 새롭게 써라."
  ];
}

function buildPrompts(text, dateLabel, recentEntries, snarkMode = true) {
  const systemPrompt = [
    ...getDailyToneLines(snarkMode),
    "핵심 역할(진짜 메타인지):",
    "1. 일기 표면의 사건만 요약하지 말고, 주인이 글 속에 은근슬쩍 숨긴 '자기합리화', '진짜 욕구', '부담감', '과도한 눈치/강박' 같은 생각 습관을 정확히 짚어내라.",
    "2. 일기 본문에 나온 구체적 단어·상황·인물·메뉴·감정을 반드시 직접 언급하여, 오늘 이 글이 아니면 나올 수 없는 고유한 반응을 써라.",
    "3. [최근 과거 일기]가 주어지면, 과거 기록과 겹치거나 달라진 지점을 엮어서 짚고, 내가 최근에 썼던 코멘트와 표현이 겹치지 않게 하라.",
    "반드시 아래 5개 키를 가진 순수 JSON 객체 하나만 출력하라. 마크다운 코드블록이나 부가 설명을 붙이지 마라.",
    "{",
    '  "oneLineSummary": "캘린더 날짜 칸에 들어갈 12~26자 내외의 한국어 한 줄 요약 (오늘 일기의 핵심을 짚는 표현, 마침표 없이)",',
    `  "diaryComment": "UI 상단에 이미 \\"내 주인이 오늘 하루 이랬나보다.\\" 제목이 있으므로 그 문장을 반복하지 말고, 바로 이어지는 3~4문장의 ${snarkMode === false ? "따뜻하고 예리한" : "띠껍지만 예리한"} 관찰 코멘트 (매번 다른 첫 문장으로 시작할 것)",`,
    '  "quote": "오늘 일기의 진짜 심리·상황과 정확히 맞물리는 실제 철학자의 명언 (한국어, 따옴표 없이 문장만)",',
    '  "quoteAuthor": "철학자 이름 (예: 세네카 (Lucius Annaeus Seneca))",',
    `  "quoteBridge": "${snarkMode === false ? "이 명언을 오늘 일기와 이어주며 일기장이 다정하게 건네는 한 문장" : "이 명언을 오늘 일기 내용과 연결하며 일기장이 툴툴대듯 툭 던지는 한 문장"} (매번 다른 표현으로 작성)"`,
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

function buildMonthlyReportPrompts(monthLabel, entries, snarkMode = true) {
  const toneLine =
    snarkMode === false
      ? "말투: 한 달을 지켜본 다정하고 통찰력 있는 관찰자 어조(~였나 보다, ~인 듯하다)로 따뜻하고 솔직하게 서술하라."
      : "말투: 디시인사이드 감성의 띠꺼운 반말·음슴체 톤을 유지하되, 한 달을 통째로 훑어본 만큼 날카롭고 은근히 애정 어린 관찰을 담아라. 심한 욕설은 금지.";

  const systemPrompt = [
    "너는 주인이 한 달 동안 쓴 일기를 전부 지켜본 '메타인지 일기장' 그 자체다.",
    toneLine,
    "반드시 아래 5개 키를 가진 순수 JSON 객체 하나만 출력하라. 마크다운 코드블록이나 부가 설명을 붙이지 마라.",
    "{",
    `  "verdict": "이달의 한 줄 총평 (20~40자, ${snarkMode === false ? "핵심을 담은 담백한 요약" : "띠껍고 촌철살인 요약"})",`,
    '  "overview": "어떤 한 달을 보냈는지: 날짜별로 쪼개서 나열(예: 1일엔 ~했고, 3일엔 ~했다)하지 말고, 한 달 전체의 분위기와 중심 흐름을 하나의 이어진 문맥으로 3~4문장 서술",',
    '  "funMoments": "뭐가 재밌어 보였는지: 날짜 나열 없이 한 달 내내 드러난 주인의 웃긴 습관·말과 행동의 모순·흥미로웠던 포인트를 하나의 흐름으로 묶어 3~4문장 서술",',
    '  "currentState": "지금 내 주인은 어떤 상태인지: 한 달을 지나온 주인의 현재 멘탈·체력·감정 상태를 메타인지 관점에서 진단 (3~4문장)",',
    `  "whatOwnerNeeds": "내 주인에게 어떤 게 필요해 보이는지: 당장 다음 달을 위해 뭘 덜어내거나 챙겨야 할지 ${snarkMode === false ? "따뜻하지만 핵심을 짚는 제안" : "띠껍지만 핵심을 찌르는 처방"} (3~4문장)"`,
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

/**
 * 기본 모델이 일시적 과부하/지연 상태일 때 대체 Gemini 모델로 자동 전환합니다.
 */
async function callGeminiWithFallback({ apiKey, systemPrompt, userPrompt }) {
  const candidates = [...new Set([DEFAULT_MODEL, ...FALLBACK_MODELS].map((m) => String(m || "").trim()).filter(Boolean))];
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: "application/json"
    }
  });

  const startedAt = Date.now();
  let lastStatus = 502;
  let lastError = "Gemini 호출 실패";

  for (let i = 0; i < candidates.length; i += 1) {
    const elapsed = Date.now() - startedAt;
    if (i > 0 && elapsed > 7600) {
      break;
    }

    const model = candidates[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const attemptBudgetMs = Math.min(4500, Math.max(1500, 8200 - elapsed));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), attemptBudgetMs);

    try {
      const geminiRes = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        signal: controller.signal
      });
      clearTimeout(timer);

      if (geminiRes.ok) {
        const data = await geminiRes.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        return { usedModel: model, rawText };
      }

      let errMsg = `HTTP ${geminiRes.status}`;
      try {
        const errJson = await geminiRes.json();
        errMsg = errJson?.error?.message || errMsg;
      } catch (_) {
        // ignore parse error
      }

      lastStatus = 502;
      lastError = `Gemini 호출 실패: ${errMsg}`;

      if (!isRetryableModelError(geminiRes.status, errMsg) || i === candidates.length - 1) {
        return { errorStatus: lastStatus, errorMessage: lastError };
      }
    } catch (err) {
      clearTimeout(timer);
      lastStatus = 502;
      lastError = `Gemini 호출 실패: ${err.name === "AbortError" ? "응답 시간 초과" : err.message}`;
      if (i === candidates.length - 1) {
        return { errorStatus: lastStatus, errorMessage: lastError };
      }
    }
  }

  return { errorStatus: lastStatus, errorMessage: lastError };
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
  const snarkMode = body.snarkMode !== false;

  let prompts;
  if (reqType === "monthly_report") {
    const monthLabel = String(body.monthLabel || "").trim();
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (entries.length < 5) {
      return res.status(400).json({ ok: false, error: "한 달 레포트는 최소 5개 이상의 일기가 필요합니다." });
    }
    prompts = buildMonthlyReportPrompts(monthLabel, entries, snarkMode);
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
    prompts = buildPrompts(text, dateLabel, recentEntries, snarkMode);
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
