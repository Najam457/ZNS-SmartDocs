
import { generateWithOllama } from "../ai/ollamaProvider.js";

const DEFAULT_VAT_PERCENT = 5;

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function toNumber(value, fieldName) {
  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    throw new Error(
      `Invalid ${fieldName} in market pricing response.`
    );
  }

  return number;
}

/**
 * Search live UAE market information and generate
 * market-based pricing recommendations.
 *
 * Tavily supplies external research evidence.
 * Ollama generates the structured recommendation.
 * All financial calculations are deterministic.
 */
export async function researchMarketPricing({
  rawInput,
  location = "United Arab Emirates",
  ollamaModel = process.env.OLLAMA_MODEL || "qwen2.5:3b",
  tavilyApiKey
}) {
  if (!tavilyApiKey) {
    throw new Error(
      "Market research is not configured. Add TAVILY_API_KEY to the backend .env file."
    );
  }

  if (!rawInput || String(rawInput).trim().length < 30) {
    throw new Error(
      "The RFx details are insufficient for market pricing research."
    );
  }

  // --------------------------------------------------
  // 1. Search UAE market information
  // --------------------------------------------------

  const searchQuery = [
    "UAE",
    location,
    "current 2026 commercial cleaning manpower supply monthly rates",
    "cleaner salary employment cost accommodation transport insurance",
    "facility management cleaning service pricing"
  ].join(" ");

  const searchResponse = await fetch(
    "https://api.tavily.com/search",
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        api_key: tavilyApiKey,
        query: searchQuery,
        search_depth: "advanced",
        topic: "general",
        max_results: 8,
        include_answer: false,
        include_raw_content: false
      })
    }
  );

  if (!searchResponse.ok) {
    throw new Error(
      `Market search failed (${searchResponse.status}).`
    );
  }

  const searchData = await searchResponse.json();

  const sources = (searchData.results || [])
    .filter(item => item.url && item.content)
    .map(item => ({
      title: String(
        item.title || "Market reference"
      ).slice(0, 250),

      url: item.url,

      content: String(item.content).slice(0, 2500),

      publishedDate: item.published_date || null
    }));

  if (sources.length < 2) {
    throw new Error(
      "Not enough market references were found. Try again later or review the RFx location."
    );
  }

  // --------------------------------------------------
  // 2. Prepare evidence for Ollama
  // --------------------------------------------------

  const evidence = sources.map((source, index) => (
    `SOURCE ${index + 1}\n` +
    `Title: ${source.title}\n` +
    `URL: ${source.url}\n` +
    `Published: ${source.publishedDate || "Not stated"}\n` +
    `Information: ${source.content}`
  )).join("\n\n");

  const prompt = `
You are a UAE commercial cleaning and facilities-management pricing analyst.

Your task is to recommend competitive SELLING PRICES for the RFx below.

IMPORTANT RULES:

- Use only the supplied market research evidence and the RFx.
- Do not invent market rates, salary figures, source URLs or facts.
- A worker's salary is NOT the same as a supplier's selling price.
- Distinguish monthly manpower supply from hourly cleaning services.
- Consider location, contract duration, working hours, weekly days,
  manpower quantity, accommodation, transport, insurance, uniforms,
  PPE, supervision, replacement requirements and service scope.
- Recommend commercially competitive middle-of-market rates.
- Do not automatically choose the lowest or highest rate.
- Do not include VAT in unit selling prices.
- Do not assume that every cost is included if the RFx assigns it to the customer.
- If evidence is insufficient for a reliable price, set confidence to "low"
  and explain what is missing. Do not fabricate a rate.
- Your recommended unitSellingPrice must be a positive AED amount.
- marketLow and marketHigh must be supported by evidence where possible.
- Use quantity and unit from the RFx. If quantity cannot be established,
  use 1 and clearly explain the assumption.
- Cite supporting research using source numbers, e.g. [1], [2].
- Return JSON only.

RFx LOCATION:
${location}

RFx DETAILS:
${String(rawInput).slice(0, 14000)}

LIVE MARKET RESEARCH:
${evidence}

Return exactly this JSON structure:

{
  "currency": "AED",
  "summary": "Short explanation of the recommendation",
  "assumptions": ["..."],
  "exclusions": ["..."],
  "warnings": ["..."],
  "lineItems": [
    {
      "description": "Dedicated cleaning manpower",
      "quantity": 1,
      "unit": "person/month",
      "unitSellingPrice": 0,
      "marketLow": 0,
      "marketHigh": 0,
      "confidence": "low",
      "reasoning": "Explain recommendation and cite source numbers."
    }
  ]
}

Do not return markdown or text outside the JSON.
`;

  // --------------------------------------------------
  // 3. Generate structured pricing using the shared
  //    Ollama provider.
  //
  // This reuses the same working connection, streaming,
  // timeout handling and JSON validation as RFx analysis.
  // --------------------------------------------------

  const recommendation = await generateWithOllama(prompt);

  if (
    !recommendation ||
    typeof recommendation !== "object" ||
    Array.isArray(recommendation)
  ) {
    throw new Error(
      "Ollama returned an invalid market pricing response."
    );
  }

  if (
    !Array.isArray(recommendation.lineItems) ||
    recommendation.lineItems.length === 0
  ) {
    throw new Error(
      "The AI did not return any pricing line items."
    );
  }

  // --------------------------------------------------
  // 4. Validate AI-generated pricing
  // --------------------------------------------------

  const lineItems = recommendation.lineItems.map(
    (item, index) => {
      const quantity = toNumber(
        item.quantity,
        `quantity on line ${index + 1}`
      );

      const unitSellingPrice = toNumber(
        item.unitSellingPrice,
        `selling price on line ${index + 1}`
      );

      if (quantity <= 0 || unitSellingPrice <= 0) {
        throw new Error(
          `Pricing line ${index + 1} must have a positive quantity and price.`
        );
      }

      const marketLow = item.marketLow == null
        ? null
        : toNumber(item.marketLow, "market low");

      const marketHigh = item.marketHigh == null
        ? null
        : toNumber(item.marketHigh, "market high");

      if (
        marketLow !== null &&
        marketHigh !== null &&
        marketLow > marketHigh
      ) {
        throw new Error(
          `Market range is invalid on pricing line ${index + 1}.`
        );
      }

      const reasoning = String(
        item.reasoning || ""
      ).slice(0, 1500);

      const sourceNumbers = [
        ...reasoning.matchAll(/\[(\d+)\]/g)
      ]
        .map(match => Number(match[1]))
        .filter(number =>
          number >= 1 && number <= sources.length
        );

      return {
        description: String(
          item.description || `Pricing line ${index + 1}`
        ).trim(),

        quantity,

        unit: String(
          item.unit || "unit"
        ).trim(),

        unitSellingPrice: roundMoney(unitSellingPrice),

        marketLow: marketLow === null
          ? null
          : roundMoney(marketLow),

        marketHigh: marketHigh === null
          ? null
          : roundMoney(marketHigh),

        confidence: [
          "low",
          "medium",
          "high"
        ].includes(item.confidence)
          ? item.confidence
          : "low",

        reasoning,

        sourceNumbers
      };
    }
  );

  // --------------------------------------------------
  // 5. Return recommendation and research references
  // --------------------------------------------------

  return {
    currency: "AED",

    summary: String(
      recommendation.summary || ""
    ),

    assumptions: Array.isArray(recommendation.assumptions)
      ? recommendation.assumptions.map(String)
      : [],

    exclusions: Array.isArray(recommendation.exclusions)
      ? recommendation.exclusions.map(String)
      : [],

    warnings: Array.isArray(recommendation.warnings)
      ? recommendation.warnings.map(String)
      : [],

    lineItems,

    sources: sources.map((source, index) => ({
      number: index + 1,
      title: source.title,
      url: source.url,
      publishedDate: source.publishedDate
    })),

    researchProvider: "Tavily web search + Ollama",

    researchModel: ollamaModel,

    researchedAt: new Date()
  };
}

/**
 * Calculate totals using approved or edited selling prices.
 *
 * This function does not use AI.
 */
export function calculatePricing({
  lineItems,
  vatPercent = DEFAULT_VAT_PERCENT
}) {
  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    throw new Error(
      "Add at least one pricing line item."
    );
  }

  const vat = Number(vatPercent);

  if (
    !Number.isFinite(vat) ||
    vat < 0 ||
    vat > 100
  ) {
    throw new Error(
      "VAT percentage must be between 0 and 100."
    );
  }

  const calculatedItems = lineItems.map(
    (item, index) => {
      const description = String(
        item.description || ""
      ).trim();

      const quantity = Number(item.quantity);

      const unitSellingPrice = Number(
        item.unitSellingPrice
      );

      if (
        !description ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(unitSellingPrice) ||
        unitSellingPrice <= 0
      ) {
        throw new Error(
          `Pricing line ${index + 1} has invalid details or selling price.`
        );
      }

      return {
        ...item,

        description,

        quantity,

        unitSellingPrice: roundMoney(
          unitSellingPrice
        ),

        lineTotal: roundMoney(
          quantity * unitSellingPrice
        )
      };
    }
  );

  const subtotal = roundMoney(
    calculatedItems.reduce(
      (sum, item) => sum + item.lineTotal,
      0
    )
  );

  const vatAmount = roundMoney(
    subtotal * vat / 100
  );

  return {
    currency: "AED",

    items: calculatedItems,

    subtotal,

    vatPercent: vat,

    vatAmount,

    grandTotal: roundMoney(
      subtotal + vatAmount
    ),

    calculatedAt: new Date()
  };
}
