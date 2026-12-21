// Fallback for labels the regex rules miss. Sends ONLY field labels and profile key names to Groq, never profile values.
const URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile';

// labels: string[]; keys: profile keys to choose from. Returns { [label]: key } for confident matches only.
export async function askGroq(labels, keys, apiKey = process.env.GROQ_API_KEY) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: `Map each job-form field label to the best profile key, or null if none fits. Allowed keys: ${keys.join(', ')}. Reply with a JSON object {"<label>": "<key or null>"} covering every label.` },
        { role: 'user', content: JSON.stringify(labels) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const answer = JSON.parse((await res.json()).choices[0].message.content);
  // Model output is untrusted: keep only known keys.
  return Object.fromEntries(Object.entries(answer).filter(([, k]) => keys.includes(k)));
}
