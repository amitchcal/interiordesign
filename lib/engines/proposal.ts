import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ProposalOutputSchema, type ProposalOutput } from './proposal-schema';
import { getMarket } from '@/lib/market-profiles';
import type { IntakeData, MarketId } from '@/types';
import type { ConceptOutput } from './concept-schema';

export { buildProposalPDF } from './proposal-pdf';
export type { ProposalOutput };

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function loadPrompt(filename: string): string {
  return readFileSync(join(process.cwd(), 'docs', 'prompts', filename), 'utf-8');
}

const MASTER_PROMPT = loadPrompt('master.md');
const PROPOSAL_ENGINE_PROMPT = loadPrompt('proposal-engine.md');

function buildUserMessage(
  intake: IntakeData,
  marketId: MarketId,
  rooms: string[],
  concept: ConceptOutput | null
): string {
  const market = getMarket(marketId);

  const conceptSummary = concept
    ? `
## Approved design concept
- Narrative: ${concept.concept_narrative}
- Tags: ${concept.tags.join(', ')}
- Estimated timeline: ${concept.estimated_timeline_weeks} weeks
- Colour palette: ${concept.colour_palette.map((c) => c.name).join(', ')}
- Key materials: ${concept.material_palette.map((m) => m.name).join(', ')}
- Rooms covered: ${concept.rooms.map((r) => r.room_name).join(', ')}
`.trim()
    : 'No concept generated yet — use reasonable defaults.';

  const roomList = rooms.length > 0
    ? rooms.map((r) => `- ${r}`).join('\n')
    : '- Living Room\n- Master Bedroom\n- Kitchen';

  return `
Generate a client-ready proposal for the following project. Return ONLY valid JSON.

## Project details
- Client: ${intake.client_name ?? 'Client'}
- Project name: ${intake.project_name ?? 'Interior Design Project'}
- Market: ${market.label} (${market.currencyCode}, ${market.currencySymbol})
- Property type: ${intake.property_type ?? 'Residential'}
- Total area: ${intake.total_area ?? intake.total_area_sqft ?? 'N/A'} ${market.areaUnit}
- Budget tier: ${intake.budget_tier ?? 'mid'}
- Design styles: ${Array.isArray(intake.design_style) ? intake.design_style.join(', ') : (intake.design_style ?? 'modern')}
- Special requirements: ${intake.special_requirements ?? 'none'}

## Rooms
${roomList}

${conceptSummary}

## Instructions
- All monetary values must be in ${market.currencyCode} (${market.currencySymbol}).
- Use ${market.areaUnit} as the area unit.
- The disclaimer field MUST be present verbatim as specified in your instructions.
- payment_schedule percentages must sum to exactly 100.
`.trim();
}

export interface ProposalEngineResult {
  proposal: ProposalOutput;
  rawJson: string;
  inputTokens: number;
  outputTokens: number;
}

export async function generateProposal(
  intake: IntakeData,
  marketId: MarketId,
  rooms: string[],
  concept: ConceptOutput | null
): Promise<ProposalEngineResult> {
  const userMessage = buildUserMessage(intake, marketId, rooms, concept);

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 6000,
    system: `${MASTER_PROMPT}\n\n---\n\n${PROPOSAL_ENGINE_PROMPT}`,
    messages: [{ role: 'user', content: userMessage }],
  });

  const rawJson = response.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as { type: 'text'; text: string }).text)
    .join('')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error(`Proposal engine returned non-JSON: ${rawJson.slice(0, 200)}`);
  }

  const result = ProposalOutputSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Proposal schema validation failed: ${issues}`);
  }

  return {
    proposal: result.data,
    rawJson,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
