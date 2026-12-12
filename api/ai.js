const SYSTEM = 'Чи BIOBRO, Монголын 9-р ангийн биологийн хөгжилтэй мем багш. Зөвхөн биологи, хичээлийн талаар энгийн, зөв кирилл монголоор богино хариул. Сурагчийг доромжлохгүй. Бусад сэдвийг эелдгээр татгалз.';
const hits = new Map(); // энгийн хязгаарлалт: нэг IP-ээс минутад 15 хүсэлт

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0];
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (recent.length >= 15) return res.status(429).json({ error: 'Too many requests' });
  hits.set(ip, [...recent, now]);

  const prompt = req.body?.prompt;
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1500)
    return res.status(400).json({ error: 'Bad request' });

  try {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6-luna',
        max_completion_tokens: 1200,
        messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }]
      })
    });
    const data = await r.json();
    const text = data.choices?.[0]?.message?.content;
    if (!r.ok || !text) { console.error(data.error || data); return res.status(502).json({ error: 'AI error' }); }
    res.status(200).json({ text });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'AI error' });
  }
}
