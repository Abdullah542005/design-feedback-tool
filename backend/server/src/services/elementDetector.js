import { GoogleGenAI, Type } from '@google/genai';

let aiClient = null;

function getGeminiClient() {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return aiClient;
}

const DETECTION_SCHEMA = {
  type: Type.ARRAY,
  description: 'List of distinct UI elements visible in the design mockup.',
  items: {
    type: Type.OBJECT,
    properties: {
      label: {
        type: Type.STRING,
        description:
          'Concise human-readable name of the UI component, e.g. "Primary Sign Up Button", "Top Navigation Bar", "Hero Heading", "Pricing Card".',
      },
      elementType: {
        type: Type.STRING,
        description:
          'Component category such as button, input, navbar, card, heading, image, modal, icon, or badge.',
      },
      box_2d: {
        type: Type.ARRAY,
        description:
          'Bounding box [ymin, xmin, ymax, xmax] normalized to integers between 0 and 1000.',
        items: { type: Type.INTEGER },
      },
    },
    required: ['label', 'elementType', 'box_2d'],
  },
};

export async function detectUiElements(buffer, mimeType = 'image/png') {
  const ai = getGeminiClient();
  if (!ai) {
    console.warn('GEMINI_API_KEY not configured; skipping UI element detection.');
    return [];
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [
        {
          inlineData: {
            data: buffer.toString('base64'),
            mimeType,
          },
        },
        'Identify all distinct interactive and structural UI elements in this interface design (buttons, form inputs, navigation bars, cards, hero sections, modals, headings, icons). Return accurate 2D bounding boxes in [ymin, xmin, ymax, xmax] format on a 0 to 1000 scale.',
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: DETECTION_SCHEMA,
        temperature: 0.1,
      },
    });

    const rawList = JSON.parse(response.text || '[]');
    if (!Array.isArray(rawList)) return [];

    return rawList
      .map((item, idx) => {
        if (!Array.isArray(item.box_2d) || item.box_2d.length !== 4) {
          return null;
        }
        const [rawYmin, rawXmin, rawYmax, rawXmax] = item.box_2d.map((n) =>
          Math.max(0, Math.min(1000, Number(n) || 0))
        );

        if (rawXmax <= rawXmin || rawYmax <= rawYmin) return null;

        const x = Number((rawXmin / 10).toFixed(2));
        const y = Number((rawYmin / 10).toFixed(2));
        const w = Number(((rawXmax - rawXmin) / 10).toFixed(2));
        const h = Number(((rawYmax - rawYmin) / 10).toFixed(2));

        // Skip degenerate slivers (< 0.5% width or height)
        if (w < 0.5 || h < 0.5) return null;

        return {
          id: `el_${idx + 1}`,
          label: String(item.label || 'UI Element').trim(),
          elementType: String(item.elementType || 'ui-element').trim(),
          x,
          y,
          w,
          h,
        };
      })
      .filter(Boolean);
  } catch (err) {
    console.error('Gemini UI detection failed (continuing without boxes):', err.message);
    return [];
  }
}