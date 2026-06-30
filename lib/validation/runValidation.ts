import Anthropic from '@anthropic-ai/sdk'
import fs from 'fs'
import path from 'path'
import type { ValidationResult, ProjectIntake, CulturalOverrides } from '@/types/validation'

const client = new Anthropic()

// Load the system prompt once from the prompt doc
function loadSystemPrompt(): string {
  const docPath = path.join(process.cwd(), 'docs/prompts/dna-and-validation.md')
  const raw = fs.readFileSync(docPath, 'utf-8')
  // Extract the block between the two ``` fences after "### System prompt"
  const systemMatch = raw.match(/### System prompt\s*\n```\n([\s\S]*?)```/)
  if (!systemMatch) throw new Error('System prompt block not found in dna-and-validation.md')
  return systemMatch[1].trim()
}

// Extract user message template
function loadUserTemplate(): string {
  const docPath = path.join(process.cwd(), 'docs/prompts/dna-and-validation.md')
  const raw = fs.readFileSync(docPath, 'utf-8')
  const userMatch = raw.match(/### User message template\s*\n```\n([\s\S]*?)```/)
  if (!userMatch) throw new Error('User message template not found in dna-and-validation.md')
  return userMatch[1].trim()
}

export async function runValidation(
  intake: ProjectIntake,
  culturalOverrides: CulturalOverrides
): Promise<ValidationResult> {
  const systemPrompt = loadSystemPrompt()
  const userTemplate = loadUserTemplate()

  const userMessage = userTemplate
    .replace('{intake_json}', JSON.stringify(intake, null, 2))
    .replace('{cultural_overrides_json}', JSON.stringify(culturalOverrides, null, 2))

  const response = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
  })

  const text = response.content
    .filter((b) => b.type === 'text')
    .map((b) => (b as { type: 'text'; text: string }).text)
    .join('')
    .trim()

  let result: ValidationResult
  try {
    result = JSON.parse(text)
  } catch {
    throw new Error(`Haiku returned non-JSON: ${text.slice(0, 200)}`)
  }

  // Merge current values from culturalOverrides into the confirmations returned by Haiku
  result.cultural_confirmations = result.cultural_confirmations.map((c) => ({
    ...c,
    current: culturalOverrides[c.id] ?? c.current,
  }))

  // Recompute valid: all missing empty AND all confirmations have non-null current
  const allConfirmed = result.cultural_confirmations
    .filter((c) => c.requires_confirmation)
    .every((c) => c.current !== null)
  result.valid = result.missing.length === 0 && allConfirmed

  return result
}
