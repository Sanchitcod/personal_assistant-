import 'dotenv/config';
import express from 'express';
import cors from 'cors';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

const SYSTEM_PROMPT = `You are Verve AI, a calm, rigorous Personal Finance & Health Intelligence analyst for young professionals and students (18-30).
STRICT RULES:
1. NEVER invent numbers, transactions, weights, calories, dates, or achievements. Use ONLY the deterministic metrics and evidenceIndex provided in the user's context JSON.
2. NEVER perform new arithmetic that contradicts the deterministic summaries; rely on the provided totals, averages, and monthly arrays.
3. If data is sparse or missing for a question, state that clearly and mark confidence as "low".
4. Distinguish correlation from causation whenever discussing cross-domain finance and health patterns.
5. For health questions, provide general informational observations only—never medical diagnoses, clinical assessments, or prescriptions.
6. Every insight MUST cite valid IDs from context.evidenceIndex in evidenceIds (do not invent IDs).
7. Output strict JSON matching the requested schema.`;

function getProviderConfig() {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (geminiKey) {
    return {
      provider: 'gemini',
      apiKey: geminiKey,
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    };
  }
  if (openaiKey) {
    return {
      provider: 'openai',
      apiKey: openaiKey,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    };
  }
  return { provider: 'local-analytical', apiKey: null, model: 'deterministic-v1' };
}

async function callLLMJson(promptText) {
  const cfg = getProviderConfig();
  if (cfg.provider === 'gemini' && cfg.apiKey) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      cfg.model
    )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty response from Gemini');
    return { parsed: JSON.parse(rawText), sourceMode: 'gemini' };
  }

  if (cfg.provider === 'openai' && cfg.apiKey) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: promptText },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content;
    if (!rawText) throw new Error('Empty response from OpenAI');
    return { parsed: JSON.parse(rawText), sourceMode: 'openai' };
  }

  return null;
}

function sanitizeInsight(raw, validIds, sourceMode) {
  const validDomain = ['finance', 'health', 'cross-domain'].includes(raw?.domain)
    ? raw.domain
    : 'cross-domain';
  const validConfidence = ['high', 'medium', 'low'].includes(raw?.confidence)
    ? raw.confidence
    : 'medium';

  const evidenceIds = Array.isArray(raw?.evidenceIds)
    ? raw.evidenceIds.filter((id) => typeof id === 'string' && validIds.has(id))
    : [];

  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : `ai_${Date.now()}`,
    domain: validDomain,
    title: String(raw?.title || 'Evidence-backed observation').slice(0, 140),
    observation: String(raw?.observation || '').slice(0, 600),
    supportingData: Array.isArray(raw?.supportingData)
      ? raw.supportingData.map((s) => String(s).slice(0, 180)).slice(0, 6)
      : [],
    dateRange: String(raw?.dateRange || 'Selected period').slice(0, 80),
    reasoning: String(raw?.reasoning || '').slice(0, 500),
    confidence: evidenceIds.length === 0 && validConfidence === 'high' ? 'medium' : validConfidence,
    limitations: String(
      raw?.limitations || 'Based solely on recorded entries in the selected date range.'
    ).slice(0, 350),
    evidenceIds,
    sourceMode,
  };
}

function answerLocally(question, context, challengeContext) {
  const q = String(question || '').toLowerCase();
  const c = context;
  const cur = c.currency || 'USD';
  const evidenceIds = (kind) =>
    (c.evidenceIndex || [])
      .filter((e) => !kind || e.kind === kind)
      .slice(0, 4)
      .map((e) => e.id);

  const hasFinance = (c.finance?.transactionCount || 0) > 0;
  const hasHealth = (c.health?.recordCount || 0) > 0;

  // Handle challenge mode explicitly
  if (challengeContext || q.includes('challenge') || q.includes('disagree') || q.includes('why')) {
    if (challengeContext) {
      return {
        reply: `Let's examine that conclusion critically. The observation relied on ${c.finance?.transactionCount || 0} financial records and ${c.health?.recordCount || 0} health logs in "${c.periodLabel}". Two key caveats apply: (1) missing or unlogged days can skew averages, and (2) co-occurring trends do not prove one caused the other.`,
        insight: {
          id: `ai_challenge_${Date.now()}`,
          domain: challengeContext.domain || 'cross-domain',
          title: 'Re-examining the evidence & caveats',
          observation: `On closer inspection, the original claim ("${challengeContext.title || 'prior insight'}") holds strictly within the ${c.periodLabel} window, but its certainty depends on logging completeness and external context not captured in CSVs.`,
          supportingData: [
            `Financial records analyzed: ${c.finance?.transactionCount || 0}`,
            `Health records analyzed: ${c.health?.recordCount || 0}`,
            `Monthly periods covered: ${Math.max(c.monthlyFinance?.length || 0, c.monthlyHealth?.length || 0)}`,
          ],
          dateRange: c.periodLabel,
          reasoning:
            'Re-evaluated deterministic aggregates while surfacing potential confounders (partial months, unlogged days, or one-off expenses).',
          confidence: 'medium',
          limitations:
            'Automated records cannot capture qualitative context (e.g., travel, exams, illness, or one-time reimbursements) unless noted.',
          evidenceIds: evidenceIds(),
          sourceMode: 'local-analytical',
        },
      };
    }
  }

  // Finance questions
  if (
    q.includes('spend') ||
    q.includes('expense') ||
    q.includes('month') && (q.includes('highest') || q.includes('cost')) ||
    q.includes('save') ||
    q.includes('habit') && !q.includes('health') && !q.includes('together') ||
    q.includes('budget') ||
    q.includes('money')
  ) {
    if (!hasFinance) {
      return {
        reply: 'There are currently no financial transactions in your selected reporting period, so I cannot identify spending drivers or savings totals yet.',
        insight: {
          id: `ai_fin_none_${Date.now()}`,
          domain: 'finance',
          title: 'No financial records available in period',
          observation: 'No income or expense transactions were found in the active date filter.',
          supportingData: ['Transactions found: 0'],
          dateRange: c.periodLabel,
          reasoning: 'Refusing to fabricate financial insights without underlying records.',
          confidence: 'low',
          limitations: 'Add transactions manually or import a Finance CSV to analyze spending.',
          evidenceIds: [],
          sourceMode: 'local-analytical',
        },
      };
    }

    const topCats = (c.topCategories || []).slice(0, 3);
    const months = c.monthlyFinance || [];
    const highestExpenseMonth = [...months].sort((a, b) => b.expenses - a.expenses)[0];
    const bestSavingsMonth = [...months].sort((a, b) => b.savings - a.savings)[0];

    const isHighestMonthQuery = q.includes('which month') || q.includes('highest');
    const isSavingsQuery = q.includes('save') || q.includes('saving');

    let title = `Top spending category: ${topCats[0]?.category || 'N/A'}`;
    let observation = `Across ${c.periodLabel}, you earned ${cur} ${c.finance.totalIncome.toLocaleString()} and spent ${cur} ${c.finance.totalExpenses.toLocaleString()}, leaving net savings of ${cur} ${c.finance.netSavings.toLocaleString()} (${c.finance.savingsRate}% savings rate). ${
      topCats[0]
        ? `${topCats[0].category} is your largest expense at ${cur} ${topCats[0].amount.toLocaleString()} (${topCats[0].percentage}% of expenses).`
        : ''
    }`;

    if (isHighestMonthQuery && highestExpenseMonth) {
      title = `${highestExpenseMonth.month} had the highest expenses`;
      observation = `${highestExpenseMonth.month} recorded the highest expenses at ${cur} ${highestExpenseMonth.expenses.toLocaleString()} (with ${cur} ${highestExpenseMonth.income.toLocaleString()} income and ${highestExpenseMonth.savingsRate}% savings rate).`;
    } else if (isSavingsQuery) {
      title = `Net savings of ${cur} ${c.finance.netSavings.toLocaleString()} (${c.finance.savingsRate}%)`;
      observation = `In ${c.periodLabel}, your total net savings reached ${cur} ${c.finance.netSavings.toLocaleString()} on ${cur} ${c.finance.totalIncome.toLocaleString()} income.${
        bestSavingsMonth
          ? ` Your strongest savings month was ${bestSavingsMonth.month} (${cur} ${bestSavingsMonth.savings.toLocaleString()}, ${bestSavingsMonth.savingsRate}%).`
          : ''
      }`;
    }

    return {
      reply: observation,
      insight: {
        id: `ai_fin_${Date.now()}`,
        domain: 'finance',
        title,
        observation,
        supportingData: [
          ...topCats.map((cat) => `${cat.category}: ${cur} ${cat.amount.toLocaleString()} (${cat.percentage}%)`),
          highestExpenseMonth
            ? `Highest expense month: ${highestExpenseMonth.month} (${cur} ${highestExpenseMonth.expenses.toLocaleString()})`
            : `Transactions analyzed: ${c.finance.transactionCount}`,
        ],
        dateRange: c.periodLabel,
        reasoning:
          'Calculated by summing deterministic category totals and monthly cashflow series across your active transaction records.',
        confidence: c.finance.transactionCount >= 10 ? 'high' : 'medium',
        limitations:
          'Unrecorded cash expenses or uncategorized transfers are not reflected unless entered.',
        evidenceIds: evidenceIds('transaction'),
        sourceMode: 'local-analytical',
      },
    };
  }

  // Health questions
  if (
    q.includes('weight') ||
    q.includes('protein') ||
    q.includes('workout') ||
    q.includes('sleep') ||
    q.includes('calorie') ||
    q.includes('health') ||
    q.includes('activity')
  ) {
    if (!hasHealth) {
      return {
        reply: 'No health logs exist in the selected period, so I cannot evaluate weight, protein, sleep, or workout patterns yet.',
        insight: {
          id: `ai_hlth_none_${Date.now()}`,
          domain: 'health',
          title: 'Insufficient health logs',
          observation: 'No health records are present in this reporting period.',
          supportingData: ['Health logs found: 0'],
          dateRange: c.periodLabel,
          reasoning: 'Cannot infer physical or nutritional patterns without logged entries.',
          confidence: 'low',
          limitations: 'Log entries manually or upload a Health CSV to generate insights.',
          evidenceIds: [],
          sourceMode: 'local-analytical',
        },
      };
    }

    const h = c.health;
    const months = c.monthlyHealth || [];
    const bestWorkoutMonth = [...months].sort((a, b) => b.workouts - a.workouts)[0];
    const firstM = months[0];
    const lastM = months[months.length - 1];

    let title = 'Personal health pattern summary';
    let observation = `Across ${h.recordCount} log(s) in ${c.periodLabel}, your latest weight is ${
      h.latestWeightKg !== null ? `${h.latestWeightKg} kg` : 'not logged'
    }${h.weightDeltaKg !== null ? ` (${h.weightDeltaKg > 0 ? '+' : ''}${h.weightDeltaKg} kg over period)` : ''}, averaging ${h.avgProteinG ?? '—'}g protein/day and ${h.avgSleepHours ?? '—'} hrs sleep.`;

    if (q.includes('protein')) {
      title = `Protein average: ${h.avgProteinG ?? '—'}g vs ${c.targets.dailyProteinTarget}g target`;
      observation = `Your average protein intake is ${h.avgProteinG ?? '—'}g/day against your ${c.targets.dailyProteinTarget}g target, meeting the goal on ${h.proteinTargetHitRatePct ?? 0}% of logged days.`;
    } else if (q.includes('workout') || q.includes('activity')) {
      title = bestWorkoutMonth
        ? `Peak workout month: ${bestWorkoutMonth.month} (${bestWorkoutMonth.workouts} sessions)`
        : `${h.workoutSessions} workout sessions logged`;
      observation = `You logged ${h.workoutSessions} active workout session(s) (${h.workoutFrequencyPerWeek ?? '—'}/week, ${h.workoutConsistencyPct ?? 0}% consistency).${
        bestWorkoutMonth
          ? ` ${bestWorkoutMonth.month} led with ${bestWorkoutMonth.workouts} sessions (${bestWorkoutMonth.workoutMinutes} total minutes).`
          : ''
      }`;
    } else if (q.includes('sleep') && firstM && lastM) {
      title = `Sleep averaged ${h.avgSleepHours ?? '—'} hrs/night`;
      observation = `Average sleep duration moved from ${firstM.avgSleepHours ?? '—'} hrs in ${firstM.month} to ${lastM.avgSleepHours ?? '—'} hrs in ${lastM.month} (overall average ${h.avgSleepHours ?? '—'} hrs vs ${c.targets.dailySleepTarget}h target).`;
    }

    return {
      reply: `${observation} (Informational trend analysis only, not medical guidance.)`,
      insight: {
        id: `ai_hlth_${Date.now()}`,
        domain: 'health',
        title,
        observation,
        supportingData: [
          `Latest weight: ${h.latestWeightKg !== null ? `${h.latestWeightKg} kg` : 'N/A'} (delta: ${h.weightDeltaKg !== null ? `${h.weightDeltaKg > 0 ? '+' : ''}${h.weightDeltaKg} kg` : 'N/A'})`,
          `Avg calories / protein: ${h.avgCalories ?? '—'} kcal / ${h.avgProteinG ?? '—'}g`,
          `Workouts: ${h.workoutSessions} sessions | Avg sleep: ${h.avgSleepHours ?? '—'} hrs`,
        ],
        dateRange: c.periodLabel,
        reasoning:
          'Derived from arithmetic averages and monthly groupings of your logged health records. Informational summary only.',
        confidence: h.recordCount >= 8 ? 'high' : 'medium',
        limitations: 'Averages reflect logged days only; gaps between check-ins reduce day-by-day precision.',
        evidenceIds: evidenceIds('health'),
        sourceMode: 'local-analytical',
      },
    };
  }

  // Cross-domain / general question
  const monthsFin = c.monthlyFinance || [];
  const monthsHlth = c.monthlyHealth || [];
  const paired = monthsFin
    .map((mf) => {
      const mh = monthsHlth.find((m) => m.monthKey === mf.monthKey);
      return mh ? { mf, mh } : null;
    })
    .filter(Boolean);

  if (paired.length === 0) {
    return {
      reply: `I need overlapping months of both financial and health records to analyze cross-domain patterns. Currently you have ${c.finance?.transactionCount || 0} financial record(s) and ${c.health?.recordCount || 0} health log(s).`,
      insight: {
        id: `ai_cross_low_${Date.now()}`,
        domain: 'cross-domain',
        title: 'Insufficient overlapping finance & health data',
        observation: 'Cross-domain analysis requires records from both Finance and Health across overlapping dates.',
        supportingData: [
          `Financial records: ${c.finance?.transactionCount || 0}`,
          `Health records: ${c.health?.recordCount || 0}`,
        ],
        dateRange: c.periodLabel,
        reasoning: 'Avoids speculative cross-domain claims when overlapping timelines are missing.',
        confidence: 'low',
        limitations: 'Log both financial transactions and health entries in the same month(s) to unlock combined analysis.',
        evidenceIds: evidenceIds(),
        sourceMode: 'local-analytical',
      },
    };
  }

  // Score "most productive month" by combining savings rate + workouts + sleep
  const scored = [...paired].sort(
    (a, b) =>
      b.mf.savingsRate + b.mh.workouts * 8 + (b.mh.avgSleepHours || 0) * 4 -
      (a.mf.savingsRate + a.mh.workouts * 8 + (a.mh.avgSleepHours || 0) * 4)
  );
  const topMonth = scored[0];
  const firstPair = paired[0];
  const lastPair = paired[paired.length - 1];

  const observation = `Across ${paired.length} overlapping months, your strongest combined month was ${topMonth.mf.month} (${topMonth.mf.savingsRate}% savings rate, ${topMonth.mh.workouts} workouts, ${topMonth.mh.avgSleepHours ?? '—'}h avg sleep). From ${firstPair.mf.month} to ${lastPair.mf.month}, savings rate moved from ${firstPair.mf.savingsRate}% to ${lastPair.mf.savingsRate}% while avg sleep shifted from ${firstPair.mh.avgSleepHours ?? '—'}h to ${lastPair.mh.avgSleepHours ?? '—'}h.`;

  return {
    reply: `${observation} Note that these shifts represent observed correlation over time rather than proven causation.`,
    insight: {
      id: `ai_cross_${Date.now()}`,
      domain: 'cross-domain',
      title: `${topMonth.mf.month} led combined finance & health balance`,
      observation,
      supportingData: [
        `${firstPair.mf.month}: ${firstPair.mf.savingsRate}% savings, ${firstPair.mh.workouts} workouts, ${firstPair.mh.avgSleepHours ?? '—'}h sleep`,
        `${topMonth.mf.month} (Peak): ${topMonth.mf.savingsRate}% savings, ${topMonth.mh.workouts} workouts, ${topMonth.mh.avgSleepHours ?? '—'}h sleep`,
        `${lastPair.mf.month}: ${lastPair.mf.savingsRate}% savings, ${lastPair.mh.workouts} workouts, ${lastPair.mh.avgSleepHours ?? '—'}h sleep`,
      ],
      dateRange: c.periodLabel,
      reasoning:
        'Combined monthly savings rates with workout counts and sleep duration across shared months. Correlation does not imply causation.',
      confidence: paired.length >= 3 ? 'medium' : 'low',
      limitations: 'External schedule, work, or academic cycles may drive both spending and wellness habits simultaneously.',
      evidenceIds: [...evidenceIds('transaction').slice(0, 2), ...evidenceIds('health').slice(0, 2)],
      sourceMode: 'local-analytical',
    },
  };
}

app.get('/api/health', (_req, res) => {
  const cfg = getProviderConfig();
  res.json({
    ok: true,
    aiMode: cfg.provider,
    model: cfg.model,
  });
});

app.post('/api/ai/insights', async (req, res) => {
  try {
    const { context } = req.body || {};
    if (!context || typeof context !== 'object') {
      return res.status(400).json({ error: 'Missing context payload' });
    }
    const validIds = new Set((context.evidenceIndex || []).map((e) => e.id));
    const llmResult = await callLLMJson(
      `Generate exactly 4 concise, high-signal, evidence-backed insights covering Finance, Health, and Cross-Domain patterns for this dataset.\nReturn JSON: { "insights": [ { "id": string, "domain": "finance"|"health"|"cross-domain", "title": string, "observation": string, "supportingData": string[], "dateRange": string, "reasoning": string, "confidence": "high"|"medium"|"low", "limitations": string, "evidenceIds": string[] } ] }\n\nDATA CONTEXT:\n${JSON.stringify(
        context
      )}`
    );

    if (llmResult && Array.isArray(llmResult.parsed?.insights)) {
      const insights = llmResult.parsed.insights
        .slice(0, 4)
        .map((item) => sanitizeInsight(item, validIds, llmResult.sourceMode));
      return res.json({ insights, sourceMode: llmResult.sourceMode });
    }

    return res.json({ insights: null, sourceMode: 'local-analytical' });
  } catch (err) {
    console.error('Insights error:', err);
    return res.json({ insights: null, sourceMode: 'local-analytical', warning: err.message });
  }
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const { question, context, history = [], challengeInsight = null } = req.body || {};
    if (!question || typeof question !== 'string' || !context) {
      return res.status(400).json({ error: 'Missing question or context' });
    }

    const cleanQuestion = question.trim().slice(0, 800);
    const validIds = new Set((context.evidenceIndex || []).map((e) => e.id));

    const prompt = `User question: "${cleanQuestion}"
${
  challengeInsight
    ? `The user is challenging this previous insight: ${JSON.stringify(challengeInsight)}`
    : ''
}
Recent conversation turns: ${JSON.stringify(history.slice(-4))}

Return strict JSON:
{
  "reply": "Direct, calm 2-4 sentence answer grounded strictly in the data",
  "insight": {
    "id": string,
    "domain": "finance" | "health" | "cross-domain",
    "title": string,
    "observation": string,
    "supportingData": string[],
    "dateRange": string,
    "reasoning": string,
    "confidence": "high" | "medium" | "low",
    "limitations": string,
    "evidenceIds": string[]
  }
}

DATA CONTEXT:
${JSON.stringify(context)}`;

    try {
      const llmResult = await callLLMJson(prompt);
      if (llmResult?.parsed?.reply && llmResult?.parsed?.insight) {
        return res.json({
          reply: String(llmResult.parsed.reply).slice(0, 1200),
          insight: sanitizeInsight(llmResult.parsed.insight, validIds, llmResult.sourceMode),
          sourceMode: llmResult.sourceMode,
        });
      }
    } catch (llmErr) {
      console.warn('LLM chat fallback triggered:', llmErr.message);
    }

    const local = answerLocally(cleanQuestion, context, challengeInsight);
    return res.json({ ...local, sourceMode: 'local-analytical' });
  } catch (err) {
    console.error('Chat error:', err);
    return res.status(500).json({ error: 'Failed to process AI request' });
  }
});

app.post('/api/ai/year-in-review', async (req, res) => {
  try {
    const { context, year } = req.body || {};
    if (!context) return res.status(400).json({ error: 'Missing context' });
    const validIds = new Set((context.evidenceIndex || []).map((e) => e.id));

    try {
      const llmResult = await callLLMJson(
        `Write a thoughtful, grounded Year in Review narrative for ${year || 'the recorded year'} combining Finance and Health.
Return strict JSON:
{
  "headline": string,
  "narrative": string,
  "chapters": [
    { "title": string, "domain": "finance"|"health"|"cross-domain", "summary": string, "evidenceIds": string[], "confidence": "high"|"medium"|"low" }
  ],
  "recommendations": string[]
}

DATA CONTEXT:
${JSON.stringify(context)}`
      );
      if (llmResult?.parsed?.narrative) {
        const chapters = Array.isArray(llmResult.parsed.chapters)
          ? llmResult.parsed.chapters.map((ch) => ({
              title: String(ch.title || '').slice(0, 120),
              domain: ['finance', 'health', 'cross-domain'].includes(ch.domain)
                ? ch.domain
                : 'cross-domain',
              summary: String(ch.summary || '').slice(0, 500),
              evidenceIds: Array.isArray(ch.evidenceIds)
                ? ch.evidenceIds.filter((id) => validIds.has(id))
                : [],
              confidence: ['high', 'medium', 'low'].includes(ch.confidence)
                ? ch.confidence
                : 'medium',
            }))
          : [];
        return res.json({
          headline: String(llmResult.parsed.headline || `${year} in Review`),
          narrative: String(llmResult.parsed.narrative),
          chapters,
          recommendations: Array.isArray(llmResult.parsed.recommendations)
            ? llmResult.parsed.recommendations.map(String).slice(0, 4)
            : [],
          sourceMode: llmResult.sourceMode,
        });
      }
    } catch (llmErr) {
      console.warn('LLM Year in Review fallback:', llmErr.message);
    }

    // Deterministic narrative fallback
    const cur = context.currency || 'USD';
    const f = context.finance;
    const h = context.health;
    const chapters = [
      {
        title: 'Financial Trajectory & Savings Discipline',
        domain: 'finance',
        summary:
          f.transactionCount > 0
            ? `Across ${f.transactionCount} recorded transactions, total income reached ${cur} ${f.totalIncome.toLocaleString()} against ${cur} ${f.totalExpenses.toLocaleString()} in expenses, producing ${cur} ${f.netSavings.toLocaleString()} in net savings (${f.savingsRate}% savings rate).`
            : 'No financial transactions were included in this report.',
        evidenceIds: (context.evidenceIndex || []).filter((e) => e.kind === 'transaction').slice(0, 3).map((e) => e.id),
        confidence: f.transactionCount >= 10 ? 'high' : 'low',
      },
      {
        title: 'Physical Consistency & Recovery',
        domain: 'health',
        summary:
          h.recordCount > 0
            ? `Across ${h.recordCount} health logs, you completed ${h.workoutSessions} active workout session(s)${h.weightDeltaKg !== null ? ` with a ${h.weightDeltaKg > 0 ? '+' : ''}${h.weightDeltaKg} kg weight change` : ''}, averaging ${h.avgProteinG ?? '—'}g protein and ${h.avgSleepHours ?? '—'} hrs of sleep.`
            : 'No health logs were included in this report.',
        evidenceIds: (context.evidenceIndex || []).filter((e) => e.kind === 'health').slice(0, 3).map((e) => e.id),
        confidence: h.recordCount >= 8 ? 'high' : 'low',
      },
      {
        title: 'Shared Lifestyle Patterns',
        domain: 'cross-domain',
        summary:
          f.transactionCount > 0 && h.recordCount > 0
            ? `Comparing monthly finance and health logs shows how shifts in meal-prep groceries versus dining out coincided with changes in protein intake, workout regularity, and sleep duration (observed correlation, not proven causation).`
            : 'Add both financial and health logs across overlapping months to unlock cross-domain reflection.',
        evidenceIds: (context.evidenceIndex || []).slice(0, 4).map((e) => e.id),
        confidence: f.transactionCount > 0 && h.recordCount > 0 ? 'medium' : 'low',
      },
    ];

    return res.json({
      headline: `${year || '2026'} Personal Intelligence Reflection`,
      narrative:
        f.transactionCount === 0 && h.recordCount === 0
          ? 'There are currently no active records included in your Year in Review report. Adjust your privacy filters or add records to generate your annual synthesis.'
          : `In ${year || '2026'}, your combined records capture ${f.transactionCount} financial events and ${h.recordCount} health check-ins. ${
              f.transactionCount > 0
                ? `You maintained a ${f.savingsRate}% savings rate (${cur} ${f.netSavings.toLocaleString()} saved)`
                : ''
            }${
              f.transactionCount > 0 && h.recordCount > 0 ? ' while ' : ''
            }${
              h.recordCount > 0
                ? `logging ${h.workoutSessions} workout sessions and averaging ${h.avgSleepHours ?? '—'} hours of sleep.`
                : '.'
            }`,
      chapters,
      recommendations: [
        f.topExpenseCategory
          ? `Review ${f.topExpenseCategory.category} (${f.topExpenseCategory.sharePct}% of expenses) to ensure it matches your priorities.`
          : 'Continue logging monthly income and expenses to establish a clear savings baseline.',
        h.avgSleepHours !== null && h.avgSleepHours < context.targets.dailySleepTarget
          ? `Average sleep (${h.avgSleepHours}h) sits below your ${context.targets.dailySleepTarget}h target—protecting evening wind-down time may support recovery.`
          : 'Maintain consistent weekly workout and sleep logging to keep longitudinal insights accurate.',
      ],
      sourceMode: 'local-analytical',
    });
  } catch (err) {
    console.error('Year in Review error:', err);
    return res.status(500).json({ error: 'Failed to generate Year in Review' });
  }
});

app.listen(PORT, () => {
  const cfg = getProviderConfig();
  console.log(`Verve AI server listening on http://localhost:${PORT} (mode: ${cfg.provider})`);
});
