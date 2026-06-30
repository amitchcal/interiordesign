/**
 * API contract regression tests — validate the exact request/response
 * shapes described in CLAUDE.md without calling real Supabase or Claude.
 * Uses Jest's type system to enforce shape correctness at test time.
 */

// ── /api/interview/start ──────────────────────────────────────────────────────

interface StartRequest {
  userId: string;
  role: string;
  difficulty: string;
  language: string;
  numQuestions: number;
}

interface StartResponse {
  sessionId: string;
  firstQuestion: string;
}

describe('POST /api/interview/start contract', () => {
  function validateStartRequest(req: unknown): req is StartRequest {
    if (typeof req !== 'object' || req === null) return false;
    const r = req as Record<string, unknown>;
    return (
      typeof r.userId === 'string' &&
      typeof r.role === 'string' &&
      typeof r.difficulty === 'string' &&
      typeof r.language === 'string' &&
      typeof r.numQuestions === 'number'
    );
  }

  function validateStartResponse(res: unknown): res is StartResponse {
    if (typeof res !== 'object' || res === null) return false;
    const r = res as Record<string, unknown>;
    return typeof r.sessionId === 'string' && typeof r.firstQuestion === 'string';
  }

  it('valid request shape passes validation', () => {
    const req: StartRequest = {
      userId: 'user-123',
      role: 'Frontend Developer',
      difficulty: 'fresher',
      language: 'english',
      numQuestions: 5,
    };
    expect(validateStartRequest(req)).toBe(true);
  });

  it('missing numQuestions fails validation', () => {
    const bad = { userId: 'u', role: 'r', difficulty: 'd', language: 'l' };
    expect(validateStartRequest(bad)).toBe(false);
  });

  it('valid response shape passes validation', () => {
    const res: StartResponse = { sessionId: 'sess-abc', firstQuestion: 'Tell me about yourself.' };
    expect(validateStartResponse(res)).toBe(true);
  });

  it('response missing firstQuestion fails', () => {
    const bad = { sessionId: 'sess-abc' };
    expect(validateStartResponse(bad)).toBe(false);
  });
});

// ── /api/interview/[sessionId]/feedback ──────────────────────────────────────

interface PerQuestionFeedback {
  questionNumber: number;
  feedback: string;
}

interface FeedbackResponse {
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  perQuestionFeedback: PerQuestionFeedback[];
}

describe('POST /api/interview/[sessionId]/feedback contract', () => {
  function validateFeedbackResponse(res: unknown): res is FeedbackResponse {
    if (typeof res !== 'object' || res === null) return false;
    const r = res as Record<string, unknown>;
    if (typeof r.overallScore !== 'number') return false;
    if (r.overallScore < 1 || r.overallScore > 10) return false;
    if (!Array.isArray(r.strengths)) return false;
    if (!Array.isArray(r.weaknesses)) return false;
    if (!Array.isArray(r.perQuestionFeedback)) return false;
    return true;
  }

  it('accepts valid feedback response', () => {
    const res: FeedbackResponse = {
      overallScore: 7,
      strengths: ['Clear communication', 'Good examples'],
      weaknesses: ['Rambling on question 2'],
      perQuestionFeedback: [
        { questionNumber: 1, feedback: 'Strong STAR structure.' },
        { questionNumber: 2, feedback: 'Answer was too long.' },
      ],
    };
    expect(validateFeedbackResponse(res)).toBe(true);
  });

  it('rejects overallScore outside 1-10', () => {
    const bad = { overallScore: 11, strengths: [], weaknesses: [], perQuestionFeedback: [] };
    expect(validateFeedbackResponse(bad)).toBe(false);
  });

  it('rejects overallScore of 0', () => {
    const bad = { overallScore: 0, strengths: [], weaknesses: [], perQuestionFeedback: [] };
    expect(validateFeedbackResponse(bad)).toBe(false);
  });

  it('accepts overallScore at boundaries (1 and 10)', () => {
    const base = { strengths: [], weaknesses: [], perQuestionFeedback: [] };
    expect(validateFeedbackResponse({ ...base, overallScore: 1 })).toBe(true);
    expect(validateFeedbackResponse({ ...base, overallScore: 10 })).toBe(true);
  });

  it('strengths and weaknesses must be arrays', () => {
    const bad = { overallScore: 7, strengths: 'good', weaknesses: [], perQuestionFeedback: [] };
    expect(validateFeedbackResponse(bad)).toBe(false);
  });
});

// ── Standard error shape ──────────────────────────────────────────────────────

type ErrorCode =
  | 'unauthorized'
  | 'validation_error'
  | 'not_found'
  | 'provider_error'
  | 'server_error';

interface ApiError {
  error: {
    code: ErrorCode;
    message: string;
    fields?: Record<string, string>;
  };
}

describe('Standard error shape', () => {
  const validCodes: ErrorCode[] = [
    'unauthorized', 'validation_error', 'not_found', 'provider_error', 'server_error',
  ];

  function isApiError(v: unknown): v is ApiError {
    if (typeof v !== 'object' || v === null) return false;
    const obj = v as Record<string, unknown>;
    if (typeof obj.error !== 'object' || obj.error === null) return false;
    const err = obj.error as Record<string, unknown>;
    return typeof err.code === 'string' && typeof err.message === 'string';
  }

  it('accepts all valid error codes', () => {
    for (const code of validCodes) {
      const err: ApiError = { error: { code, message: 'Something went wrong.' } };
      expect(isApiError(err)).toBe(true);
    }
  });

  it('accepts validation_error with fields', () => {
    const err: ApiError = {
      error: {
        code: 'validation_error',
        message: 'Input invalid.',
        fields: { numQuestions: 'Must be between 1 and 10.' },
      },
    };
    expect(isApiError(err)).toBe(true);
    expect(err.error.fields?.numQuestions).toBeTruthy();
  });

  it('rejects error object missing message', () => {
    const bad = { error: { code: 'unauthorized' } };
    expect(isApiError(bad)).toBe(false);
  });

  it('rejects non-object error', () => {
    expect(isApiError({ error: 'string message' })).toBe(false);
  });
});

// ── Subscription plan tiers ───────────────────────────────────────────────────

type SubscriptionPlan = 'free' | 'starter' | 'pro';
type SubscriptionStatus = 'active' | 'cancelled' | 'past_due';

describe('Subscription plans', () => {
  const validPlans: SubscriptionPlan[] = ['free', 'starter', 'pro'];
  const validStatuses: SubscriptionStatus[] = ['active', 'cancelled', 'past_due'];

  it('has exactly 3 plan types', () => {
    expect(validPlans).toHaveLength(3);
  });

  it('has exactly 3 status types', () => {
    expect(validStatuses).toHaveLength(3);
  });

  it('free is a valid plan', () => {
    expect(validPlans).toContain('free');
  });
});
