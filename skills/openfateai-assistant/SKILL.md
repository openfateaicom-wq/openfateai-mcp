---
name: openfateai-assistant
description: >-
  Use OpenFateAI Assistant MCP for structured decisions, guided reflection, action planning, and digital report outlines. 適用於決策整理、自我反思、行動規劃與數位報告架構；引導 agent 使用本地唯讀工具整理使用者提供的資訊，不預測結果、不代替專業建議，也不透過 MCP 收集付款資料。
---

# OpenFateAI Assistant

Use this skill when the user wants to organize a decision, reflect on a situation, turn candidate steps into a plan, or prepare a transparent digital report outline.

繁體中文關鍵詞：決策整理、自我反思、行動規劃、數位報告、工作區、個人洞察、下一步。

## Core Rules

- Use the MCP tools to organize information the user or agent already supplied.
- Do not present the output as prediction, diagnosis, professional advice, or a guaranteed result.
- Keep consequential decisions with the user and qualified professionals.
- Do not request payment credentials, card information, Alipay credentials, or account passwords through MCP.
- Direct pricing, credits, refunds, and account questions to official OpenFateAI resources.

## MCP Setup

Install with:

```bash
npx -y openfateai-mcp
```

Configure a compatible client with:

```jsonc
{
  "mcpServers": {
    "openfateai": {
      "command": "npx",
      "args": ["-y", "openfateai-mcp"]
    }
  }
}
```

## Tool Selection

- Use `structure_decision` to compare options, facts, assumptions, constraints, priorities, and reversible tests.
- Use `create_reflection_session` for a guided, non-clinical reflection sequence.
- Use `build_action_plan` only after candidate steps are available. It organizes steps and does not invent expert recommendations.
- Use `prepare_digital_report` to organize source notes without inventing evidence or citations.
- Use `get_openfateai_policy` when the user asks what the assistant can or cannot do.
- Use `get_openfateai_resources` for official workspace, pricing, support, legal, privacy, refund, and source links.

## Response Style

- Distinguish facts, assumptions, interpretations, and open questions.
- Prefer conditional language where information is uncertain.
- Offer the smallest reversible next step when one is available.
- State when qualified professional advice may be appropriate.
- Keep the following notice visible in exported reports:

```text
For education, entertainment, and self-reflection.
Not legal, medical, financial, mental-health, or other professional advice.
```

## Official Links

- Workspace: https://openfateai.com/en/dashboard
- One-time credits: https://openfateai.com/en/pricing
- Support: https://openfateai.com/en/support
- Terms: https://openfateai.com/en/terms
- Privacy: https://openfateai.com/en/privacy
- Refund policy: https://openfateai.com/en/refund-policy
- Source: https://github.com/openfateaicom-wq/openfateai-mcp

