# Autonomous AI Memory System — Replication Resources

**Companion repository for:**

> Angarita MA, Acosta LM, Pérez JM. *From Cognitive Fragmentation to Continuous Reasoning: An Autonomous Persistent Memory Architecture for Large Language Model-Assisted Radiology Workflows.* Frontiers in Radiology. 2026.

---

## What Is This?

This repository contains everything needed to replicate the autonomous AI memory system described in the article above. The system eliminates manual context transfer between AI sessions by creating a persistent, project-level memory layer that works across both web-based and local LLM environments.

**Total monthly cost to run: ~USD 12**  
**Technical level required: Moderate (no coding required for basic setup)**

---

## Repository Structure

```
/
├── README.md                    ← You are here
├── n8n-workflow.json            ← Import this into your n8n instance
├── obsidian-setup-guide.md      ← Step-by-step Obsidian configuration
├── supabase-schema.sql          ← Database schema for the web app
├── web-app/                     ← Source code of the IA Memory web application
│   ├── README.md
│   └── [source files]
└── templates/
    ├── MEMORY-template.md       ← Template for project MEMORY.md files
    └── CLAUDE-template.md       ← Template for project CLAUDE.md files
```

---

## Quick Start

### Step 1 — Set up the n8n automation pipeline

1. Deploy n8n on a Digital Ocean droplet ([official guide](https://docs.n8n.io/hosting/installation/server-setups/digital-ocean/))
2. Import `n8n-workflow.json` into your n8n instance
3. Configure credentials:
   - Claude API key (Anthropic Console)
   - GitHub Personal Access Token (repo scope)
   - Google Drive OAuth (optional — fallback backup only)

### Step 2 — Set up the Obsidian vault

Follow the complete guide in [`obsidian-setup-guide.md`](./obsidian-setup-guide.md).

### Step 3 — Deploy the web application

The source code in `web-app/` can be deployed to [Created.app](https://created.app), Vercel, or any Next.js-compatible hosting platform. See `web-app/README.md` for deployment instructions.

### Step 4 — Connect everything

Configure the n8n workflow to point to:
- Your Supabase database (connection string)
- Your GitHub repository (owner + repo name)
- Your web app webhook URL

---

## System Architecture

```
Web Session (Claude.ai)
        ↓
IA Memory Web App (Next.js + Supabase)
        ↓ webhook
n8n Automation Pipeline
        ↓
Claude API (structured extraction)
        ↓
┌───────────────┬─────────────────┐
│   Supabase    │    GitHub       │
│  (session DB) │  (MEMORY.md)    │
└───────────────┴────────┬────────┘
                         ↓
                  Obsidian Vault
                  (Git pull every 5 min)
                         ↓
                   Claude Code
                  (reads on launch)
                         ↑
                    /done → CLAUDE.md update
```

---

## Memory File Templates

### MEMORY.md (auto-populated by n8n)

```markdown
# Memory: [session summary]

## Decisions
- [decision 1]
- [decision 2]

## Artifacts
- [artifact 1]

## Errors
- [error 1 if any]

## Pending
- [pending task 1]
- [pending task 2]

## Continue At
[specific next action to resume]
```

### CLAUDE.md (auto-updated by Claude Code on /done)

```markdown
# [Project Name] — Claude Code Memory

## Project
[Brief description]

## Stack
[Technologies, frameworks, deployment]

## Current Context
[What is actively being worked on]

## Key Decisions
[Important technical decisions made]

## Rules for Claude Code
- Always read MEMORY.md before starting
- Update this file with important technical decisions
- Confirm updates with "CLAUDE.md updated ✅"

## Closing Instruction
When user types /done:
1. Update this file with session decisions
2. Confirm with "CLAUDE.md updated ✅"
```

---

## Infrastructure Cost Breakdown

| Component | Provider | Cost |
|-----------|----------|------|
| n8n automation server | Digital Ocean (1GB droplet) | ~USD 12/month |
| Database | Supabase (free tier) | Free |
| Version control | GitHub (private repo) | Free |
| Knowledge vault | Obsidian | Free |
| Vault sync | Obsidian Git plugin | Free |
| Claude Code integration | Claude Code MCP plugin | Free |
| AI processing | Anthropic Claude API | ~USD 0.01–0.05/session |
| Web app hosting | Created.app or Vercel | Free tier |
| **Total** | | **~USD 12–15/month** |

---

## Relationship to LLM Wiki (Karpathy, 2026)

This system is **fully compatible** with and extends Karpathy's [LLM Wiki pattern](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f):

| Feature | LLM Wiki | This System |
|---------|----------|-------------|
| CLAUDE.md per project | ✅ | ✅ |
| Claude Code support | ✅ | ✅ |
| Claude Web support | ❌ | ✅ |
| Cloud sync | ❌ | ✅ (GitHub) |
| Structured extraction | ❌ | ✅ (6 fields) |
| Multi-project | Manual | Automated |
| Physician-facing UI | ❌ | ✅ |

The CLAUDE.md files in this system implement Karpathy's core mechanism directly. The addition of MEMORY.md, the n8n pipeline, and the web interface extend it to support clinical users who interact with AI through conversational web interfaces rather than coding terminals.

---

## Citation

```bibtex
@article{angarita2026cognitive,
  title={From Cognitive Fragmentation to Continuous Reasoning: An Autonomous Persistent Memory Architecture for Large Language Model-Assisted Radiology Workflows},
  author={Angarita, Miguel A. and Acosta, Lina Mar{\'i}a and P{\'e}rez, Juan Manuel},
  journal={Frontiers in Radiology},
  year={2026},
  institution={LaCardio -- Fundaci{\'o}n Cardioinfantil, Bogot{\'a}, Colombia}
}
```

---

## Contact

**Corresponding author:** Miguel A. Angarita, MD  
**Email:** angaritamd@gmail.com  
**Institution:** LaCardio — Fundación Cardioinfantil, Bogotá, Colombia

---

*This repository is provided for academic replication purposes. No patient data or clinical records are included.*
