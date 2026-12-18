// Suggests a budget category for an expense description using OpenRouter.
// The OpenRouter key is read from Supabase Edge Function Secrets
// (OPENROUTER_API_KEY), never written in code. Only signed-in users can call
// this function: Supabase checks their JWT before the code runs (verify_jwt).

const CATEGORIES = [
  "food",
  "groceries",
  "transport",
  "housing",
  "bills",
  "shopping",
  "health",
  "entertainment",
  "education",
  "travel",
  "wife",
  "loans",
  "other",
];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const apiKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!apiKey) return json({ error: "OPENROUTER_API_KEY is not set." }, 500);

  let description = "";
  try {
    const body = await req.json();
    description = String(body?.description ?? "").trim().slice(0, 200);
  } catch {
    return json({ error: "Send JSON like {\"description\": \"Lunch\"}." }, 400);
  }
  if (!description) return json({ error: "Description is required." }, 400);

  const model = Deno.env.get("OPENROUTER_MODEL") ?? "openai/gpt-4o-mini";

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "Budget Tracker",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 5,
      messages: [
        {
          role: "system",
          content:
            "You sort expenses into budget categories for a user in Kuwait. " +
            `Reply with exactly one word from this list and nothing else: ${CATEGORIES.join(", ")}.`,
        },
        { role: "user", content: description },
      ],
    }),
  });

  if (!res.ok) {
    console.error("OpenRouter error", res.status, await res.text());
    return json({ error: "The AI service didn't respond. Try again." }, 502);
  }

  const data = await res.json();
  const answer = String(data?.choices?.[0]?.message?.content ?? "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  const category = CATEGORIES.includes(answer) ? answer : "other";

  return json({ category });
});
