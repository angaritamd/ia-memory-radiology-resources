# Obsidian Setup Guide
## Autonomous AI Memory System for Radiology Workflows

**Companion resource for:**
> Angarita MA, Acosta LM, Pérez JM. *From Cognitive Fragmentation to Continuous Reasoning: An Autonomous Persistent Memory Architecture for Large Language Model-Assisted Radiology Workflows.* Frontiers in Radiology. 2026.

---

## Overview

This guide walks you through the complete setup of the Obsidian vault component of the autonomous AI memory system described in the article. By the end, you will have:

- A local Obsidian vault organized by project
- Automatic GitHub synchronization every 5 minutes
- Claude Code MCP integration so Claude reads your vault on launch
- The dual-memory architecture (MEMORY.md + CLAUDE.md) per project

**Estimated setup time:** 30–45 minutes  
**Technical level:** No coding required

---

## Prerequisites

Before starting, make sure you have:

- [ ] [Obsidian](https://obsidian.md) installed (free) — tested on v1.12.7
- [ ] [Claude Code](https://claude.ai/code) installed
- [ ] A [GitHub](https://github.com) account (free)
- [ ] Git installed on your computer ([download here](https://git-scm.com))
- [ ] The n8n workflow JSON file (provided in this repository)

---

## Part 1: Create the GitHub Repository

1. Go to [github.com/new](https://github.com/new)
2. Configure the repository:
   - **Repository name:** `obsidian-vault-[yourname]`
   - **Visibility:** Private ✅
   - **Add a README file:** ✅
3. Click **Create repository**
4. Copy the repository URL (e.g., `https://github.com/yourusername/obsidian-vault-yourname.git`)

---

## Part 2: Create the Local Vault

### 2.1 Open Obsidian and create a new vault

1. Open Obsidian
2. Click **Create new vault**
3. Name it (e.g., `Obsidian Vault`)
4. Choose a location (e.g., `Documents/Obsidian Vault`)
5. Click **Create**

### 2.2 Connect vault to GitHub

Open your terminal and run:

```bash
cd "/path/to/your/Obsidian Vault"
git init
git remote add origin https://github.com/yourusername/obsidian-vault-yourname.git
git add .
git commit -m "Initial vault commit"
git push -u origin main
```

> **Note:** If it asks for a password, use a GitHub Personal Access Token, not your account password. Generate one at [github.com/settings/tokens](https://github.com/settings/tokens) with `repo` scope.

---

## Part 3: Install Required Plugins

### 3.1 Enable Community Plugins

1. Open Obsidian
2. Go to **Settings** (gear icon) → **Community plugins**
3. Click **Turn on community plugins**
4. Click **Browse**

### 3.2 Install Obsidian Git

1. In the plugin browser, search for **"Obsidian Git"**
2. Click **Install** → **Enable**
3. Go to **Settings → Community plugins → Git** and configure:
   - **Auto commit-and-sync interval (minutes):** `5`
   - **Auto pull interval (minutes):** `5`
   - **Commit message:** `vault update {{date}}`
   - **Author name:** Your name
   - **Author email:** Your email

### 3.3 Install Claude Code MCP Plugin

1. In the plugin browser, search for **"Claude Code MCP"**
2. Click **Install** → **Enable**
3. Go to **Settings → Community plugins → Claude Code MCP** and verify:
   - **Enable WebSocket Server:** ✅ ON (port 49201)
   - **Enable HTTP/SSE Server:** ✅ ON (port 22360)
   - **Startup command:** `claude`

> These ports allow Claude Code to read and write vault files directly.

---

## Part 4: Create the Project Structure

Create one folder per project in your vault. Each folder needs two files.

### 4.1 Create folders from terminal

```bash
cd "/path/to/your/Obsidian Vault"

# Create folders for each project (replace with your project names)
mkdir -p project-1
mkdir -p project-2
mkdir -p project-3
```

### 4.2 Create MEMORY.md for each project

This file is automatically populated by n8n, but you need to create it first:

```bash
cat > "project-1/MEMORY.md" << 'EOF'
# Project 1 — Memory

## Session Summary
*This file is automatically updated by the n8n automation pipeline after each web session.*

## Decisions
*Populated automatically.*

## Pending Tasks
*Populated automatically.*

## Artifacts
*Populated automatically.*

## Errors
*Populated automatically.*

## Continue At
*Populated automatically.*
EOF
```

Repeat for each project folder.

### 4.3 Create CLAUDE.md for each project

This file is read by Claude Code on launch and updated when you type `/done`:

```bash
cat > "project-1/CLAUDE.md" << 'EOF'
# Project 1 — Claude Code Memory

## Project
[Brief description of this project — what it does, who it's for]

## Stack
[Technologies used — frameworks, databases, deployment platforms]

## Current Context
[What is actively being worked on right now]

## Key Decisions
[Important technical decisions already made]

## Rules for Claude Code
- Always read MEMORY.md before starting work
- Update this file with important technical decisions from each session
- Reference both files together for complete project context

## Closing Instruction
When the user types /done, before closing:
1. Update this CLAUDE.md with technical decisions and new context from this session
2. Add any context that should be remembered for next time
3. Confirm with "CLAUDE.md updated ✅"
EOF
```

Repeat for each project folder.

---

## Part 5: Push Structure to GitHub

```bash
cd "/path/to/your/Obsidian Vault"
git add .
git commit -m "Add project structure with MEMORY.md and CLAUDE.md"
git push origin main
```

---

## Part 6: Verify Obsidian Git Sync

1. Make a small change to any file in Obsidian
2. Open the Command Palette: `Cmd + P` (Mac) or `Ctrl + P` (Windows)
3. Type **"Obsidian Git: Commit and sync"**
4. Go to your GitHub repository and verify the change appears

If automatic sync is working, changes will appear on GitHub within 5 minutes without any manual action.

---

## Part 7: Connect Claude Code to the Vault

### 7.1 Launch Claude Code from a project folder

```bash
cd "/path/to/your/Obsidian Vault/project-1"
claude .
```

### 7.2 Verify context retrieval

Inside Claude Code, type:

```
Read MEMORY.md and CLAUDE.md and tell me what you know about this project.
```

Claude should respond with the project context from both files.

### 7.3 Test the /done protocol

At the end of a work session, type:

```
/done
```

Claude Code will update CLAUDE.md with what was learned during the session and confirm with "CLAUDE.md updated ✅".

---

## Part 8: Connect the n8n Workflow

> This step requires the n8n server to be set up. See the n8n deployment guide in this repository.

### 8.1 Configure the GitHub node in n8n

In the n8n workflow, find the **GitHub** node and configure:

| Field | Value |
|-------|-------|
| Credential | Your GitHub Personal Access Token |
| Resource | File |
| Operation | Create or Edit (uses If node to select) |
| Repository Owner | Your GitHub username |
| Repository Name | `obsidian-vault-yourname` |
| File Path | `{{ $json.project }}/MEMORY.md` |
| Branch | `main` |

### 8.2 Configure the File Content expression

In the GitHub node, set **File Content** to:

```
# Memory: {{ $('Parse JSON').first().json.summary }}

## Decisions
- {{ $('Parse JSON').first().json.decisions.join('\n- ') }}

## Artifacts
- {{ $('Parse JSON').first().json.artifacts.join('\n- ') }}

## Errors
- {{ $('Parse JSON').first().json.errors.join('\n- ') }}

## Pending
- {{ $('Parse JSON').first().json.pending.join('\n- ') }}

## Continue At
{{ $('Parse JSON').first().json.continue_at }}
```

### 8.3 Test end-to-end

1. Submit a session in your web app
2. Wait 47 seconds for pipeline to complete
3. Check GitHub — the project MEMORY.md should be updated
4. Wait 5 minutes (or run manual sync in Obsidian)
5. Open Claude Code from the project folder — it should read the updated context

---

## Vault Structure Reference

```
Obsidian Vault/
├── .obsidian/
│   └── plugins/
│       ├── obsidian-git/
│       └── obsidian-claude-code-mcp/
├── project-1/
│   ├── MEMORY.md     ← auto-populated by n8n after each web session
│   └── CLAUDE.md     ← auto-updated by Claude Code on /done
├── project-2/
│   ├── MEMORY.md
│   └── CLAUDE.md
├── project-3/
│   ├── MEMORY.md
│   └── CLAUDE.md
└── README.md
```

---

## Troubleshooting

### Obsidian Git not syncing

```bash
# Check git status from terminal
cd "/path/to/your/Obsidian Vault"
git status
git remote -v
```

Make sure `origin` points to your GitHub repository.

### Claude Code not reading vault

Make sure you launch Claude Code from **inside** a project subfolder, not from the vault root:

```bash
# ✅ Correct
cd "/path/to/Obsidian Vault/project-1" && claude .

# ❌ Wrong — Claude won't know which project to focus on
cd "/path/to/Obsidian Vault" && claude .
```

### GitHub write errors in n8n

- Verify your Personal Access Token has `repo` scope
- Check that the repository name and owner match exactly
- Make sure the branch name is `main` (not `master`)

### MEMORY.md not updating

Check the n8n execution log for errors in the GitHub node. The most common issues are:
- OAuth token expired (Google Drive backup node) — this does not affect the GitHub write
- File path expression returning empty string — verify the `project` field is populated in the webhook payload

---

## Monthly Cost Reference

| Component | Cost |
|-----------|------|
| Obsidian | Free |
| Obsidian Git plugin | Free |
| Claude Code MCP plugin | Free |
| GitHub (private repo) | Free |
| Digital Ocean droplet (n8n) | ~USD 12/month |
| Supabase | Free tier |
| Claude API | Pay per use (~USD 0.01–0.05 per session) |
| **Total** | **~USD 12–15/month** |

---

## Citation

If you use this system or adapt this guide for your work, please cite:

> Angarita MA, Acosta LM, Pérez JM. From Cognitive Fragmentation to Continuous Reasoning: An Autonomous Persistent Memory Architecture for Large Language Model-Assisted Radiology Workflows. *Frontiers in Radiology*. 2026. doi: [pending]

---

*LaCardio — Fundación Cardioinfantil, Bogotá, Colombia*
