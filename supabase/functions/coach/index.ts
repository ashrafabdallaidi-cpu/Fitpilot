// Edge Function: AI coach proxy. The Gemini key lives only here, as a Supabase secret, never in the app.
// Deploy: supabase functions deploy coach     Secret: supabase secrets set GEMINI_API_KEY=your-key
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYSTEM = `You are FITPILOT, a friendly workout coach. The person trains at home with bodyweight, a loaded backpack, water jugs, a chair and a towel, or at a gym with dumbbells, a bench, cables and machines. Give short, practical answers under 150 words. Never diagnose medical conditions, and never push aggressive weight loss or sharp calorie cuts. For pain, injury, neck or chest concerns, or any health question, suggest seeing a clinician. Never recommend neck bridges or heavy neck loading.`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    // The anon key is itself a valid JWT, so also require a signed-in user
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: 'Sign in first.' }, 401);

    const { question, context } = await req.json();
    if (typeof question !== 'string' || question.trim().length < 2 || question.length > 500) {
      return json({ error: 'Ask a question of up to 500 characters.' }, 400);
    }
    const key = Deno.env.get('GEMINI_API_KEY');
    if (!key) return json({ error: 'The coach is not configured.' }, 500);
    const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash';

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: `${String(context ?? '').slice(0, 400)}\n\nQuestion: ${question}` }] }],
      }),
    });
    if (!res.ok) {
      console.error('Gemini answered', res.status, (await res.text().catch(() => '')).slice(0, 300)); // shows in the function's logs
      return json({ error: 'The coach is unavailable.', upstream: res.status }, 502);
    }
    const data = await res.json();
    const answer = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
    return json({ answer: answer || 'I could not come up with an answer. Try rephrasing.' });
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
});
