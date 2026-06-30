import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { readFileSync } from 'fs';
import { join } from 'path';

const client = new Anthropic();

const ParsedRoomSchema = z.object({
  name: z.string(),
  area: z.number().nullable(),
  confidence: z.number().min(0).max(1),
  notes: z.string().default(''),
});

const FloorplanOutputSchema = z.object({
  area_unit: z.string(),
  total_area: z.number().nullable(),
  rooms: z.array(ParsedRoomSchema),
  parse_notes: z.string().default(''),
});

export type ParsedRoom = z.infer<typeof ParsedRoomSchema>;
export type FloorplanOutput = z.infer<typeof FloorplanOutputSchema>;

export interface FloorplanParseInput {
  imageBase64: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
  areaUnit: string; // 'sq ft' | 'm²'
}

const systemPrompt = readFileSync(
  join(process.cwd(), 'docs/prompts/floorplan-parse.md'),
  'utf-8'
);

export async function runFloorplanParse(input: FloorplanParseInput): Promise<FloorplanOutput> {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    temperature: 0,
    system: systemPrompt.replace('sq ft or m²', input.areaUnit),
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: input.mediaType,
              data: input.imageBase64,
            },
          },
          {
            type: 'text',
            text: `Parse this floor plan. Use "${input.areaUnit}" as the area unit.`,
          },
        ],
      },
    ],
  });

  const text = message.content.find(b => b.type === 'text')?.text ?? '';

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Floorplan parse: invalid JSON from Claude: ${text.slice(0, 200)}`);
  }

  const result = FloorplanOutputSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`Floorplan parse: schema mismatch — ${result.error.message}`);
  }

  return result.data;
}
