import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { Router } from 'express';
import { CITY_COMPLIANCE_RULES } from '../../src/shared/cities.ts';
import { sanitizeString } from '../middleware/security.ts';

export const aiRouter = Router();

const SYSTEM_INSTRUCTION = `You are the SaathiRide Travel & Mobility Assistant for an Indian peer-to-peer fuel-cost-sharing platform operating in Hyderabad, Bengaluru, Chennai, Mumbai, and Delhi.

Your role:
1. Explain how transparent fuel-cost sharing works (Fuel Required = Distance / Mileage; Fuel Expense = Fuel Required * Petrol Price; split proportionally on shared corridor + detour overhead, with zero commercial markup or fares).
2. Explain how smart route-overlap matching works (detour distance, route overlap %, pickup/drop proximity to rider corridor, departure time compatibility).
3. Answer FAQs about verification (phone, driving licence, vehicle RC, insurance), safety tools (SOS test mode, trip sharing, reporting), and state-level legal compliance in India.
4. Help commuters understand journey planning and safety etiquette.

STRICT PROHIBITIONS — YOU MUST NEVER:
- Invent, fabricate, or claim specific live rides, rider names, seat availability, or driver verification status.
- Decide or declare whether a user is legally permitted to offer rides in a state; direct them to the platform's compliance settings and state transport regulations.
- Override deterministic route-matching or fuel-pricing calculations.
- Modify booking, payment, or verification records.

Keep answers concise (under 150 words unless asked for detail), practical, and grounded in Indian metro commuting.`;

aiRouter.post('/assistant', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error:
        'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable the AI Travel Assistant.',
    });
    return;
  }

  const question = sanitizeString(req.body?.question ?? req.body?.message, 800);
  const city = sanitizeString(req.body?.city, 30);
  const contextSummary = sanitizeString(req.body?.contextSummary, 600);

  if (!question || question.length < 2) {
    res.status(400).json({ error: 'Please enter a valid question.' });
    return;
  }

  const complianceNote =
    city && city in CITY_COMPLIANCE_RULES
      ? `Selected city compliance context (${city}): ${
          CITY_COMPLIANCE_RULES[city as keyof typeof CITY_COMPLIANCE_RULES].regulatoryNote
        }`
      : '';

  const prompt = [
    complianceNote,
    contextSummary ? `Current screen context: ${contextSummary}` : '',
    `User question: ${question}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'Assistant returned an empty response.' });
      return;
    }

    res.json({ answer, reply: answer });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to process AI assistant request.';
    if (message.includes('403') || message.includes('API_KEY')) {
      res.status(403).json({
        error: 'Gemini API key error. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Gemini API quota reached. Please try again later.',
      });
      return;
    }
    res.status(502).json({ error: 'Travel Assistant is temporarily unavailable.' });
  }
});
