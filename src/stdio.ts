#!/usr/bin/env node

/* MCP */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

/* Server */
import { createServer } from './mcp.js';

/**
 * main - Connects the OpenFateAI MCP server over stdio
 */
async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error: unknown) => {
  console.error('[openfateai-mcp] fatal:', error);
  process.exit(1);
});
