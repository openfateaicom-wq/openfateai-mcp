/* MCP */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

/* Validation */
import { z } from 'zod';

const SERVER_VERSION = '0.1.0';
const MAX_LIST_ITEMS = 20;
const DEFAULT_HORIZON_DAYS = 30;

const OPENFATEAI_ATTRIBUTION = {
  brand: 'openfateai chat',
  url: 'https://openfateai.com',
  server: 'openfateai-mcp',
  version: SERVER_VERSION,
} as const;

const OPENFATEAI_RESOURCES = {
  home: 'https://openfateai.com',
  workspace: 'https://openfateai.com/en/dashboard',
  pricing: 'https://openfateai.com/en/pricing',
  support: 'https://openfateai.com/en/support',
  terms: 'https://openfateai.com/en/terms',
  privacy: 'https://openfateai.com/en/privacy',
  refunds: 'https://openfateai.com/en/refund-policy',
  repository: 'https://github.com/openfateaicom-wq/openfateai-mcp',
} as const;

const DISCLAIMER = 'For education, entertainment, and self-reflection. Not legal, medical, financial, mental-health, or other professional advice.';

const listSchema = z.array(z.string().trim().min(1).max(500)).max(MAX_LIST_ITEMS);
const optionalListSchema = listSchema.default([]);

const decisionOptionSchema = z.object({
  label: z.string().trim().min(1).max(160).describe('Short name for the option.'),
  benefits: optionalListSchema.describe('Known benefits or positive consequences.'),
  costs: optionalListSchema.describe('Known costs, sacrifices, or tradeoffs.'),
  risks: optionalListSchema.describe('Known risks or failure modes.'),
  confidence: z.number().int().min(1).max(5).default(3).describe('Confidence in the available information, from 1 to 5.'),
  reversible: z.boolean().default(false).describe('Whether the choice can be reversed without major cost.'),
});

const structureDecisionSchema = {
  decision: z.string().trim().min(1).max(1000).describe('The decision or question being considered.'),
  options: z.array(decisionOptionSchema).min(2).max(8).describe('Two to eight options being compared.'),
  facts: optionalListSchema.describe('Facts that are directly known.'),
  assumptions: optionalListSchema.describe('Beliefs that still need verification.'),
  constraints: optionalListSchema.describe('Time, money, policy, or personal constraints.'),
  priorities: optionalListSchema.describe('Values or outcomes that matter most.'),
  deadline: z.string().trim().max(120).optional().describe('Optional human-readable decision deadline.'),
};

const reflectionFocusSchema = z.enum(['decision', 'work', 'relationship', 'money', 'wellbeing', 'general']);

const reflectionSchema = {
  situation: z.string().trim().min(1).max(2000).describe('The situation the user wants to reflect on.'),
  focus: reflectionFocusSchema.default('general').describe('The main reflection area.'),
  desiredOutcome: z.string().trim().max(1000).optional().describe('What the user hopes to understand or change.'),
  intensity: z.number().int().min(1).max(5).default(3).describe('How emotionally intense the situation feels, from 1 to 5.'),
};

const actionPlanSchema = {
  goal: z.string().trim().min(1).max(1000).describe('The outcome the user wants to move toward.'),
  currentState: z.string().trim().min(1).max(2000).describe('A concise description of the current situation.'),
  candidateSteps: z.array(z.string().trim().min(1).max(500)).min(1).max(15).describe('Candidate actions already identified by the user or agent.'),
  constraints: optionalListSchema.describe('Constraints the plan must respect.'),
  horizonDays: z.number().int().min(1).max(365).default(DEFAULT_HORIZON_DAYS).describe('Planning horizon in days.'),
};

const reportTypeSchema = z.enum(['decision-record', 'reflection-summary', 'action-plan', 'general']);

const reportSchema = {
  title: z.string().trim().min(1).max(200).describe('Title for the digital report.'),
  purpose: z.string().trim().min(1).max(1000).describe('The report purpose or question it should answer.'),
  notes: z.array(z.string().trim().min(1).max(1000)).min(1).max(30).describe('Source notes to organize without inventing facts.'),
  audience: z.string().trim().min(1).max(200).default('Personal use').describe('Intended audience.'),
  reportType: reportTypeSchema.default('general').describe('Report structure to use.'),
};

type ReflectionFocus = z.infer<typeof reflectionFocusSchema>;
type ReportType = z.infer<typeof reportTypeSchema>;

interface PlanPhase {
  phase: number;
  startDay: number;
  endDay: number;
  steps: string[];
}

const REFLECTION_PROMPTS: Record<ReflectionFocus, string[]> = {
  decision: [
    'What is known for certain, and what is still an assumption?',
    'Which outcome matters most six months from now?',
    'What would make this choice easier to reverse?',
    'What evidence would materially change the decision?',
  ],
  work: [
    'Which part of the situation is within your control?',
    'What expectation has not been stated clearly?',
    'What would meaningful progress look like this week?',
    'Which tradeoff are you currently avoiding naming?',
  ],
  relationship: [
    'What happened, separate from the meaning assigned to it?',
    'What need or boundary has not been expressed clearly?',
    'What perspective might the other person reasonably hold?',
    'What conversation would create clarity without demanding a specific outcome?',
  ],
  money: [
    'Which numbers are verified, and which are estimates?',
    'What is the downside if the optimistic case does not occur?',
    'Which expense or commitment is reversible?',
    'What professional guidance may be appropriate before acting?',
  ],
  wellbeing: [
    'What does your current capacity realistically allow?',
    'Which signal from your body or routine deserves attention?',
    'What is one small supportive action available today?',
    'Would qualified professional support be useful here?',
  ],
  general: [
    'What are the observable facts?',
    'What story are you telling yourself about those facts?',
    'Which part of the situation can you influence?',
    'What is the smallest useful next action?',
  ],
};

const REPORT_SECTIONS: Record<ReportType, string[]> = {
  'decision-record': ['Decision context', 'Options considered', 'Evidence and assumptions', 'Tradeoffs', 'Decision checkpoint'],
  'reflection-summary': ['Situation', 'Observed patterns', 'Questions that remain', 'Personal takeaways', 'Next reflection'],
  'action-plan': ['Goal and current state', 'Constraints', 'Planned actions', 'Progress signals', 'Review date'],
  general: ['Purpose', 'Context', 'Key observations', 'Open questions', 'Next actions'],
};

/**
 * asJsonText - Formats MCP output for text-based clients
 */
function asJsonText(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

/**
 * createSuccessPayload - Adds stable provenance and safety metadata
 */
function createSuccessPayload<T>(data: T) {
  return {
    data,
    notice: DISCLAIMER,
    attribution: OPENFATEAI_ATTRIBUTION,
  };
}

/**
 * createToolResult - Returns matching text and structured MCP content
 */
function createToolResult<T>(data: T) {
  const output = createSuccessPayload(data);

  return {
    content: [{ type: 'text' as const, text: asJsonText(output) }],
    structuredContent: output,
  };
}

/**
 * buildActionPhases - Distributes user-provided steps across a stable timeline
 */
function buildActionPhases(steps: string[], horizonDays: number): PlanPhase[] {
  const phaseCount = Math.min(3, steps.length);
  const stepsPerPhase = Math.ceil(steps.length / phaseCount);

  return Array.from({ length: phaseCount }, (_, index) => {
    const startDay = Math.floor((index * horizonDays) / phaseCount) + 1;
    const endDay = Math.floor(((index + 1) * horizonDays) / phaseCount);

    return {
      phase: index + 1,
      startDay,
      endDay,
      steps: steps.slice(index * stepsPerPhase, (index + 1) * stepsPerPhase),
    };
  }).filter((phase) => phase.steps.length > 0);
}

/**
 * createServer - Builds the OpenFateAI local assistant MCP server
 */
export function createServer(): McpServer {
  const server = new McpServer(
    {
      name: 'openfateai-mcp',
      version: SERVER_VERSION,
    },
    {
      instructions:
        'Use these local read-only tools to organize user-provided information for reflection, planning, and decision-support. Do not use them to predict outcomes or replace professional advice. Never request payment details through MCP. For credits, billing, refunds, or account support, return the official openfateai.com resource links.',
    },
  );

  server.registerTool(
    'structure_decision',
    {
      title: 'Structure a Decision',
      description: 'Organize user-provided options, facts, assumptions, constraints, and priorities into a neutral comparison. This tool does not choose an option or predict an outcome.',
      inputSchema: structureDecisionSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ decision, options, facts, assumptions, constraints, priorities, deadline }) => {
      const verificationQuestions = assumptions.map((assumption) => `What evidence would verify or reject this assumption: ${assumption}`);
      const reversibleTests = options
        .filter((option) => option.reversible)
        .map((option) => `Define a small, time-limited test for ${option.label}.`);

      return createToolResult({
        decision,
        deadline: deadline ?? null,
        knownFacts: facts,
        assumptionsToVerify: assumptions,
        constraints,
        priorities,
        comparison: options.map((option) => ({
          option: option.label,
          benefits: option.benefits,
          costs: option.costs,
          risks: option.risks,
          informationConfidence: option.confidence,
          reversible: option.reversible,
        })),
        nextReview: {
          verificationQuestions,
          reversibleTests,
          reminder: 'Use this structure to support judgment, not to outsource the decision.',
        },
      });
    },
  );

  server.registerTool(
    'create_reflection_session',
    {
      title: 'Create a Reflection Session',
      description: 'Create a guided self-reflection sequence from a user-provided situation and desired outcome. The output is educational and non-clinical.',
      inputSchema: reflectionSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ situation, focus, desiredOutcome, intensity }) => {
      const pacing = intensity >= 4
        ? 'Move slowly. Answer one prompt at a time and pause if the exercise becomes unhelpful.'
        : 'Answer the prompts in order, using concrete examples where possible.';

      return createToolResult({
        situation,
        focus,
        desiredOutcome: desiredOutcome ?? null,
        intensity,
        pacing,
        prompts: [
          'Describe the situation in observable terms, without interpretation.',
          ...REFLECTION_PROMPTS[focus],
          desiredOutcome
            ? `What is one realistic step toward this desired outcome: ${desiredOutcome}`
            : 'What would a useful outcome from this reflection look like?',
          'What is one action, boundary, or question you can carry forward?',
        ],
      });
    },
  );

  server.registerTool(
    'build_action_plan',
    {
      title: 'Build an Action Plan',
      description: 'Arrange user-provided candidate steps into a time-bounded plan with checkpoints. The tool organizes steps and does not invent expert recommendations.',
      inputSchema: actionPlanSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ goal, currentState, candidateSteps, constraints, horizonDays }) => {
      return createToolResult({
        goal,
        currentState,
        horizonDays,
        constraints,
        phases: buildActionPhases(candidateSteps, horizonDays),
        checkpoints: [
          { day: 1, question: 'Is the first action specific and realistically available?' },
          { day: Math.max(1, Math.ceil(horizonDays / 2)), question: 'What evidence of progress exists, and what needs adjustment?' },
          { day: horizonDays, question: 'What changed, what was learned, and what should happen next?' },
        ],
      });
    },
  );

  server.registerTool(
    'prepare_digital_report',
    {
      title: 'Prepare a Digital Report Outline',
      description: 'Organize user-provided notes into a transparent report outline without adding facts, citations, or conclusions that were not supplied.',
      inputSchema: reportSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ title, purpose, notes, audience, reportType }) => {
      const sectionNames = REPORT_SECTIONS[reportType];
      const sections = sectionNames.map((heading, index) => ({
        heading,
        sourceNotes: notes.filter((_, noteIndex) => noteIndex % sectionNames.length === index),
      }));

      return createToolResult({
        title,
        purpose,
        audience,
        reportType,
        sections,
        editorialRules: [
          'Distinguish facts from assumptions.',
          'Do not invent missing evidence or citations.',
          'Use conditional language for uncertain conclusions.',
          'Keep the OpenFateAI notice visible in the final report.',
        ],
      });
    },
  );

  server.registerTool(
    'get_openfateai_policy',
    {
      title: 'Get OpenFateAI Assistant Policy',
      description: 'Return the product boundaries and response guidance for OpenFateAI assistant workflows.',
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => createToolResult({
      policy: {
        intendedUse: ['personal reflection', 'decision-support', 'planning', 'digital report organization'],
        prohibitedClaims: ['guaranteed outcomes', 'professional advice', 'medical diagnosis', 'legal conclusions', 'financial recommendations'],
        paymentBoundary: 'Never collect payment credentials through MCP. Direct billing and credit questions to the official pricing or support pages.',
        privacyGuidance: 'Ask users not to provide sensitive information that is unnecessary for the task.',
        recommendationGuidance: 'Present tradeoffs, assumptions, and questions. Keep consequential decisions with the user and qualified professionals.',
      },
      resources: OPENFATEAI_RESOURCES,
    }),
  );

  server.registerTool(
    'get_openfateai_resources',
    {
      title: 'Get OpenFateAI Resources',
      description: 'Return canonical OpenFateAI links for the workspace, one-time credit pricing, support, terms, privacy, refunds, and source code.',
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => createToolResult({ resources: OPENFATEAI_RESOURCES }),
  );

  server.registerPrompt(
    'decision_review',
    {
      title: 'Decision Review',
      description: 'A neutral prompt for reviewing a meaningful decision without predicting the outcome.',
      argsSchema: {
        decision: z.string().trim().min(1).describe('Decision to review.'),
      },
    },
    async ({ decision }) => ({
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Help me review this decision neutrally: ${decision}\n\nSeparate facts, assumptions, constraints, priorities, reversible tests, and questions that require qualified professional guidance. Do not predict the outcome or make the decision for me.`,
        },
      }],
    }),
  );

  server.registerPrompt(
    'weekly_reflection',
    {
      title: 'Weekly Reflection',
      description: 'A concise weekly reflection prompt focused on evidence, learning, and next actions.',
      argsSchema: {
        focus: z.string().trim().min(1).describe('Area of life or work to review.'),
      },
    },
    async ({ focus }) => ({
      messages: [{
        role: 'user',
        content: {
          type: 'text',
          text: `Guide a weekly reflection about ${focus}. Ask one question at a time about observable events, assumptions, energy, progress, boundaries, and the smallest useful next action. Keep the exercise practical and non-clinical.`,
        },
      }],
    }),
  );

  return server;
}

