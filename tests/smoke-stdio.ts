/* Assertions */
import assert from 'node:assert/strict';

/* Node */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/* MCP */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const filename = fileURLToPath(import.meta.url);
const directory = dirname(filename);
const STDIO_ENTRY = resolve(directory, '../dist/stdio.js');

interface TextContent {
  type: string;
  text: string;
}

interface ToolCallResult {
  content: TextContent[];
  isError?: boolean;
}

/**
 * main - Exercises the packaged stdio server through the MCP client
 */
async function main(): Promise<void> {
  const transport = new StdioClientTransport({
    command: 'node',
    args: [STDIO_ENTRY],
  });
  const client = new Client(
    { name: 'openfateai-mcp-smoke', version: '0.0.0' },
    { capabilities: {} },
  );

  await client.connect(transport);

  const tools = await client.listTools();
  const toolNames = tools.tools.map((tool) => tool.name);
  assert.deepEqual(toolNames, [
    'structure_decision',
    'create_reflection_session',
    'build_action_plan',
    'prepare_digital_report',
    'get_openfateai_policy',
    'get_openfateai_resources',
  ]);
  assert.ok(tools.tools.every((tool) => tool.annotations?.readOnlyHint === true));
  assert.ok(tools.tools.every((tool) => tool.annotations?.destructiveHint === false));
  assert.ok(!JSON.stringify(tools.tools).toLowerCase().includes('card number'));
  assert.ok(!JSON.stringify(tools.tools).toLowerCase().includes('alipay credential'));

  const decisionResult = await client.callTool({
    name: 'structure_decision',
    arguments: {
      decision: 'Choose a launch date',
      options: [
        {
          label: 'Launch this week',
          benefits: ['Earlier feedback'],
          costs: ['Less polish'],
          risks: ['Support load'],
          confidence: 3,
          reversible: true,
        },
        {
          label: 'Launch next month',
          benefits: ['More testing'],
          costs: ['Delayed feedback'],
          risks: ['Scope expansion'],
          confidence: 4,
          reversible: false,
        },
      ],
      facts: ['Checkout is working'],
      assumptions: ['Users need another feature'],
      constraints: ['Small support team'],
      priorities: ['Reliable onboarding'],
    },
  }) as ToolCallResult;
  const decisionPayload = JSON.parse(decisionResult.content[0].text);
  assert.equal(decisionPayload.attribution.brand, 'openfateai chat');
  assert.equal(decisionPayload.data.comparison.length, 2);
  assert.equal(decisionPayload.data.nextReview.reversibleTests.length, 1);

  const planResult = await client.callTool({
    name: 'build_action_plan',
    arguments: {
      goal: 'Prepare a launch',
      currentState: 'Core workflow is complete',
      candidateSteps: ['Run smoke test', 'Review support copy', 'Invite pilot users'],
      horizonDays: 21,
    },
  }) as ToolCallResult;
  const planPayload = JSON.parse(planResult.content[0].text);
  assert.equal(planPayload.data.phases.length, 3);
  assert.equal(planPayload.data.checkpoints[2].day, 21);

  const reflectionResult = await client.callTool({
    name: 'create_reflection_session',
    arguments: {
      situation: 'A project changed direction unexpectedly',
      focus: 'work',
      desiredOutcome: 'Clarify what can be controlled',
      intensity: 4,
    },
  }) as ToolCallResult;
  const reflectionPayload = JSON.parse(reflectionResult.content[0].text);
  assert.equal(reflectionPayload.data.prompts.length, 7);
  assert.match(reflectionPayload.data.pacing, /one prompt at a time/i);

  const reportResult = await client.callTool({
    name: 'prepare_digital_report',
    arguments: {
      title: 'Launch review',
      purpose: 'Record what was learned',
      notes: ['Checkout passed', 'Support copy needs review', 'Pilot users requested clearer onboarding'],
      audience: 'Product team',
      reportType: 'decision-record',
    },
  }) as ToolCallResult;
  const reportPayload = JSON.parse(reportResult.content[0].text);
  assert.equal(reportPayload.data.sections.length, 5);
  assert.equal(reportPayload.data.editorialRules.length, 4);

  const policyResult = await client.callTool({
    name: 'get_openfateai_policy',
    arguments: {},
  }) as ToolCallResult;
  const policyPayload = JSON.parse(policyResult.content[0].text);
  assert.match(policyPayload.data.policy.paymentBoundary, /Never collect payment credentials/);

  const resourcesResult = await client.callTool({
    name: 'get_openfateai_resources',
    arguments: {},
  }) as ToolCallResult;
  const resourcesPayload = JSON.parse(resourcesResult.content[0].text);
  assert.equal(resourcesPayload.data.resources.home, 'https://openfateai.com');

  const invalidResult = await client.callTool({
    name: 'structure_decision',
    arguments: {
      decision: 'Invalid single-option decision',
      options: [{ label: 'Only option' }],
    },
  }) as ToolCallResult;
  assert.equal(invalidResult.isError, true);

  const prompts = await client.listPrompts();
  assert.deepEqual(prompts.prompts.map((prompt) => prompt.name), ['decision_review', 'weekly_reflection']);

  await client.close();
  console.log('[openfateai-mcp] smoke passed');
}

main().catch((error: unknown) => {
  console.error('[openfateai-mcp] smoke failed:', error);
  process.exit(1);
});
