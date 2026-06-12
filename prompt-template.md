# Extraction Prompt Template

This is the prompt used by the n8n pipeline (Claude API call) to extract the
six structured fields from a submitted session. Companion resource for
Frontiers in Radiology manuscript 1890122.

## System / instruction prompt

```
Analyze this chat session between a user and an AI assistant.

Project: {project}
Date: {session_date}

CHAT:
{raw_chat}

Respond ONLY with valid JSON, no markdown fences, no preamble, using exactly
this schema:

{
  "summary": "one sentence describing the main achievement of the session",
  "decisions": ["decision 1", "decision 2"],
  "pending": ["pending task 1", "pending task 2"],
  "artifacts": ["artifact 1"],
  "errors": ["error 1"],
  "continue_at": "the specific next step to resume this project"
}

Rules:
- "decisions": concrete choices that were made (architecture, tools, approach).
- "pending": tasks explicitly left for later.
- "artifacts": files, scripts, documents or components produced.
- "errors": problems encountered (empty array if none).
- "continue_at": a single actionable sentence.
- All arrays may be empty but must be present.
- Do not invent content not present in the chat.
```

## Example output (six fields)

```json
{
  "summary": "Configured the GitHub write step of the automation pipeline and verified create/edit behavior.",
  "decisions": [
    "Use separate MEMORY.md files per project folder",
    "Fetch the current file SHA before every edit operation"
  ],
  "pending": [
    "Verify webhook payload includes session_id",
    "Confirm vault synchronization in the knowledge-management app",
    "Add fallback path for malformed JSON",
    "Document the retry behavior"
  ],
  "artifacts": [
    "n8n workflow with conditional create/edit branch"
  ],
  "errors": [],
  "continue_at": "Test the complete workflow with a real session to verify session_id handling and vault synchronization."
}
```

## Notes

- The pipeline parses the response as JSON; a parse failure routes the session
  to the fallback pathway (partial data persisted + raw text backed up).
- The extraction model is swappable. The same prompt works with self-hosted
  open-weights models (Llama-, Mistral- or Qwen-class) served behind an
  OpenAI-compatible endpoint, which is the recommended configuration where
  vendor dependence or cost must be minimized.
