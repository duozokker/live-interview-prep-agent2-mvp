# Agent2 — Branding Kit & YC Prep

Internal document. April 2026.

---

## 1. Positioning

| Element | Value |
|---|---|
| **Name** | Agent2 |
| **Tagline** | Turn domain experts into production AI agents. |
| **Subline** | Not just how they think — how they work. The tools, the books, the memory, the judgment calls. |
| **Investor one-liner** | Agent2 is an open-source framework that clones domain experts — their thinking, tools, reference books, and memory — into typed, production AI agents. Shadow (our closed-source engine) automates this by observing real experts at work. |
| **Category** | Domain Expert Cloning Platform / Vertical AI Infrastructure |
| **We are not** | An agent framework, an AI runtime, a chatbot builder, a prompt wrapper |

---

## 2. The Two-Layer Model

This is the core of the business. Two layers, one open, one closed.

### Layer 1: Open Source — Agent2 Framework (MIT)

The production runtime. Anyone can clone the repo, build expert agents manually or with the `/brain-clone` interview skill. This is the MongoDB/Supabase equivalent — the engine.

What it provides:
- `create_agent()` + `create_app()` — schema in, typed API out
- Knowledge search via R2R + Knowledge MCP
- Persistent memory between sessions
- Pause/resume for multi-turn clarification
- Human approval for side effects (sandbox tools)
- Provider routing for prompt cache optimization
- Built-in skills for Claude Code, Codex, Cursor, Gemini CLI

How expert cloning works (open source):
1. Run `/brain-clone` in your AI coding tool
2. Answer 8 phases of structured interview questions
3. Get a complete agent: CoT prompt, tools, knowledge collections, schemas, Docker config
4. Deploy with `docker compose up`

### Layer 2: Closed Source — Shadow (RAG-based Active Learning)

This is the real product. Instead of interviewing one expert, you **observe many experts working** and auto-extract the consensus expertise.

**What Shadow does:**

```
OBSERVATION
  Track real experts as they process cases:
  - What comes in (documents, tickets, cases, news)
  - What they do (tabs, searches, tools, databases)
  - What comes out (decisions, bookings, trades, opinions)
  - The full transformation path from input to output

EXTRACTION (from 50+ observed cases across multiple experts)
  1. Chain-of-Thought    — reverse-engineer the consensus thinking process
  2. Tool extraction      — what software/databases they actually use
  3. Knowledge extraction — what books/regulations/sites they reference
  4. Case database        — every processed case becomes an embedding

DYNAMIC FEW-SHOT
  When a new case arrives:
  1. Embed the new case
  2. Find the 5 most similar historical cases in the vector DB
  3. Inject those cases as concrete examples into the agent's context
  4. The agent doesn't just have generic thinking steps — it has
     "here's how your colleagues handled cases exactly like this one"
```

**Why this matters:** The open-source `/brain-clone` skill interviews one expert for an hour. Shadow observes 50 experts processing thousands of cases. It's the difference between asking someone how they drive vs. learning from millions of miles of driving data. Same principle Tesla uses for FSD, applied to knowledge work.

### Business Model

```
FREE (Open Source — Agent2 Framework)
  Build expert agents yourself
  Brain-clone skill for interview-based extraction
  Full framework: typed output, knowledge, memory, approval, pause/resume

PAID (Closed Source — Shadow + Agent2 Cloud)
  1. Observation-based cloning — track real experts, auto-extract everything
  2. Dynamic case matching — embedding DB, similar-case injection
  3. Multi-expert synthesis — 50 experts → one consensus agent
  4. Managed hosting — deploy and scale expert agents (Supabase for agents)
  5. Brain Clone Marketplace — pre-built expert templates, revenue share
```

---

## 3. What We Clone

This is the central point. We don't just clone the brain — we clone the entire workplace.

```
1. HOW the expert thinks        → Chain-of-Thought prompt (250+ lines)
2. WHAT tools they use           → Tools (databases, email, entity lookups)
3. WHICH books they read         → Knowledge (regulations, textbooks, PDFs via R2R)
4. WHAT they remember            → Memory (persistent notes between sessions)
5. WHEN they ask for help        → Pause/Resume + clarifying questions
6. WHAT they need sign-off for   → Sandbox tools + human approval
7. WHAT they produce             → Typed output (e.g. DATEV booking entries)
8. HOW similar past cases went   → Dynamic few-shot from case database (Shadow)
```

### Differentiation

| A prompt wrapper | Agent2 + Shadow |
|---|---|
| "You are an expert accountant" | 250-line Chain-of-Thought with workspace metaphors, thinking steps, example cases, and three mutually exclusive outcomes |
| No tools | Tools: knowledge search, entity lookup, memory, web search, email |
| No books | Reference library: R2R collections with regulations, textbooks, standards |
| No memory | Persistent memory between sessions — learns about each client |
| No approval | Sandbox tools with human approval before side effects |
| No examples | Dynamic few-shot: 5 most similar past cases injected per new case |
| Freeform text | Pydantic-validated structured output with confidence scores |

---

## 4. Brand Voice

| Attribute | Yes | No |
|---|---|---|
| **Tone** | Direct, builder-oriented, concrete | Corporate, academic, hype-y |
| **Examples** | "Clone experts. Deploy agents." | "Leverage AI to optimize workflows" |
| **Analogies** | "Your expert's desk — books, tools, notepad, phone — as an API" | "Agentic AI solution" |
| **Humor** | Dry, technical ("This is not a prompt wrapper") | Forced, meme-y |

### Messaging by audience

**For developers:**
> "Open this repo in Claude Code. Run `/brain-clone`. Answer questions about your domain. Get a production agent with tools, knowledge search, memory, and human approval."

**For CTOs:**
> "Your domain experts don't scale. Agent2 turns their expertise — how they think, what tools they use, which regulations they reference — into AI agents you deploy once and call a million times."

**For investors:**
> "Legora ($5.5B), Harvey ($11B), Basis ($1.15B) — same pattern: domain expert turned into AI agent. We open-sourced the engine, kept the cloning intelligence proprietary. $160k revenue, bootstrapped, $0 VC."

**For domain experts:**
> "We clone how you work — not what you know. Your thinking process, your reference books, your memory, your follow-up questions. As an AI agent that works 24/7."

---

## 5. Visual Identity (existing, keep as-is)

| Element | Value |
|---|---|
| **Logo** | "Agent" (Montserrat 900) + "2" (superscript) + red dot |
| **Primary Color** | #FF3B30 (red) |
| **Background** | #1A1A1A (dark) |
| **Headings** | Outfit (extrabold) |
| **Body** | DM Sans |
| **Code/Labels** | JetBrains Mono |

---

## 6. Website Messaging

**Hero:**
```
TURN DOMAIN EXPERTS INTO PRODUCTION AI AGENTS

Expert
in.

Agent
out.

Interview a domain expert. Extract how they think, what tools they use,
which books they read. Deploy a production AI agent that works like
a 20-year veteran. Call it a million times.
```

**Startup Ripper:**
```
Every expert doing repetitive work is an AI agent waiting to be deployed.

Legora    $5.5B   Cloned legal analysts
Harvey    $11B    Cloned lawyers
EvenUp    $2B     Cloned demand writers
Basis     $1.15B  Cloned accountants

Pattern: Interview expert → Extract how they work → Deploy as typed API = Expert Agent
```

**CTA:**
```
Clone experts. Deploy agents.

Your expert's thinking, their tools, their books, their memory —
extracted into a typed API that runs 24/7.
```

---

## 7. YC Application Answers

### Describe what your company does in 50 characters or less

> We turn domain experts into production AI agents.

### What is your company going to make?

> Agent2 is an open-source framework + closed-source cloning engine for turning domain experts into production AI agents. The open-source framework (Agent2) lets developers build expert agents with typed output, knowledge search, memory, and human approval. The closed-source engine (Shadow) observes real experts working — what they click, what they look up, what they produce — and automatically extracts their thinking process, tools, reference material, and decision patterns into a deployable agent. When a new case arrives, the system finds the 5 most similar past cases from the expert database and injects them as concrete examples, so the agent doesn't just think generically — it has real precedent.

### Why did you pick this idea to work on?

> We've been building vertical AI agents professionally since 2025 through our company Artesiana. Our first major product was for a German tax firm — an AI agent that processes invoices end-to-end. The hard part wasn't the LLM. It was capturing 20 years of accounting expertise into an agent that actually works in production.
>
> Our first prompt was 3 lines: "You are an expert accountant." Useless. The production version is 250 lines of structured Chain-of-Thought, plus knowledge search into DATEV regulations, persistent memory per client, clarifying questions when something is ambiguous, and human approval before side effects. That's what it takes.
>
> We built this for accounting, then realized every vertical AI company builds the same thing. Harvey for law, EvenUp for demand letters, Basis for accounting — same infrastructure, different domain. We extracted the framework (Agent2, open-source) and kept the cloning intelligence proprietary (Shadow). We've done $160k in revenue building these agents by hand. Now we're automating the extraction itself.

### Why now?

> Three things changed in the last 12 months:
>
> 1. **Models got good enough to follow complex Chain-of-Thought.** A year ago, a 250-line structured prompt with tool metaphors and conditional reasoning would confuse most models. Now Claude, Gemini, and GPT handle it reliably. The bottleneck shifted from "can the model think" to "can you tell it HOW to think."
>
> 2. **AI coding tools became mainstream.** Claude Code, Cursor, Codex, Gemini CLI — developers work inside AI tools now. Agent2's skills mean you open the repo, type `/brain-clone`, and the tool guides you through expert extraction. The AI coding tool IS the interface. This distribution channel didn't exist a year ago.
>
> 3. **Vertical AI valuations proved the market.** Harvey ($11B), Legora ($5.5B), Basis ($1.15B) — investors are pouring money into "domain expert as AI agent." But every company builds this from scratch. There's no shared foundation. We're building that foundation.

### How far along are you?

> - $160k revenue from Artesiana (our agency, building vertical AI agents on Agent2)
> - MandantLink (our invoice processing product) in testing with 5 German tax firms
> - 4M+ documents processed by Agent2-powered agents in production
> - Agent2 framework open-sourced April 2026 on GitHub
> - Shadow (closed-source cloning engine) working internally, not yet released as product
> - 9 reference agents, 39 unit tests, CI/CD, Docker deployment
> - Built-in skills for Claude Code, Codex, Cursor, Gemini CLI
> - The Sachbearbeiter agent processes German invoices end-to-end: OCR → knowledge search → clarifying questions → DATEV booking entries
> - Bootstrapped, $0 VC raised

### How will you make money?

> Open-core model. Same as MongoDB, Supabase, Vercel.
>
> 1. **Now:** Artesiana agency revenue ($160k, building vertical AI agents on Agent2 for clients)
> 2. **Next:** Shadow as SaaS — companies pay to observe their experts, auto-extract agents, and get dynamic case matching. This is the high-value product.
> 3. **Next:** Agent2 Cloud — managed hosting for expert agents. Deploy, scale, monitor. Like Supabase for agents.
> 4. **Later:** Brain Clone Marketplace — pre-built expert templates (tax, legal, compliance). Domain experts contribute, we handle infrastructure, revenue share.

### What do you understand about your users that others don't?

> The bottleneck in vertical AI isn't the model or the infrastructure — it's the domain expertise extraction.
>
> Everyone can write "You are an expert accountant." Nobody captures the 250-line Chain-of-Thought with tool metaphors, knowledge scoping, example thought processes, and three mutually exclusive outcomes that makes the agent actually work in production.
>
> We learned this building real agents for real clients. The insight: domain expertise is not a list of rules. It's a thinking process combined with a toolkit. Rules go in books (knowledge collections). Thinking goes in the prompt. Tools go on the desk. Memory persists between sessions. Past cases provide few-shot examples. That's the full picture. Everyone else stops at the prompt.

### How will users find you?

> 1. **GitHub** (open source, MIT licensed) — developers discover Agent2, use the framework, hit the ceiling of manual expert extraction, upgrade to Shadow
> 2. **AI coding tool distribution** — Agent2 ships with built-in skills. Open the repo in Claude Code, Cursor, Codex, Gemini CLI and the tool already knows how to build expert agents. This is zero-friction distribution.
> 3. **Sachbearbeiter case study** — "How we cloned a 20-year accounting veteran into an AI agent" is a compelling technical deep-dive. Posting on HN, Reddit, LinkedIn.
> 4. **Agency channel** — Artesiana builds expert agents for clients using Agent2 + Shadow. Every client project is a case study and proof point.

### Who are your competitors?

> **Direct:** Nobody does observation-based expert cloning.
>
> **Adjacent:**
> - **LangChain / CrewAI / AutoGen** — agent infrastructure, not expert extraction. They solve "how to run agents." We solve "how to build agents that actually know a domain."
> - **Custom GPTs** — no API, no typed output, no tools, no memory, no approval. Toys.
> - **Fine-tuning services** — expensive, slow, opaque, loses tool-use capability. Agent2 is prompt-based: change the books, change the behavior. No retraining needed.
> - **Vertical AI companies** (Harvey, Legora, EvenUp) — they're our customers, not competitors. They build the application layer. We provide the expert cloning infrastructure underneath.
>
> Our real competition is "build it yourself from scratch" — which is what every vertical AI company does today. We're the shared foundation.

### What's your market size?

> Every company with expensive domain experts doing repetitive specialized work.
>
> - Accounting services: $680B
> - Legal services: $950B
> - Insurance claims: $300B
> - Healthcare revenue cycle: $130B
> - Compliance / regulatory: $55B
>
> We don't replace the industry — we give companies the infrastructure to clone the repetitive 80% so the human expert focuses on the complex 20%.
>
> TAM for vertical AI infrastructure: $50B+ (based on current vertical AI valuations: Harvey $11B, Legora $5.5B, EvenUp $2B, Basis $1.15B — all building this infrastructure from scratch).

### Something impressive each founder has built or achieved

> [TO BE FILLED BY FOUNDERS — specific, quantitative achievements. Not "passionate and driven." Something like "Built X that processed Y documents generating $Z in revenue" or "Published paper on X cited Y times" or "Won X competition against Y teams."]

### What convinced you to apply to YC?

> [TO BE FILLED — personal, honest. Reference specific YC companies or advice that resonated.]

### How long have the founders known each other?

> [TO BE FILLED]

### What would you build with $500k?

> 1. **Shadow SaaS** ($200k) — the observation-based cloning product. Desktop/browser tracking, auto-extraction of CoT + tools + knowledge, case embedding database, dynamic few-shot injection. This is the proprietary moat.
> 2. **Agent2 Cloud** ($100k) — managed hosting with dashboard, one-click deploy, monitoring. From `/brain-clone` to deployed agent in under an hour.
> 3. **Developer adoption** ($100k) — Sachbearbeiter case study, conference talks, developer relations, documentation. GitHub stars and community are the open-source flywheel.
> 4. **Team** ($100k) — one senior engineer for Shadow, one for cloud platform.

---

## 8. The Proof: Sachbearbeiter

This is our strongest asset. A working expert clone in production.

**What it is:** An AI agent cloned from a 20-year accounting veteran that processes invoices for German tax firms.

**What it does:**
- Reads invoices via OCR (Docling MCP)
- Looks up DATEV/GoBD regulations in its knowledge base (R2R collections)
- Checks client history and preferences (persistent memory)
- Asks clarifying questions when something is ambiguous (pause/resume)
- Produces DATEV-compliant booking entries (typed output with Pydantic validation)
- Flags low-confidence results for human review (approval workflow)

**How the prompt is structured (5 layers):**

```
Layer 1: IDENTITY
  "You are an experienced Sachbearbeiter with 20 years of experience..."

Layer 2: WORKSPACE (tool metaphors)
  "You sit at your desk and have everything you need:"
  - Reference books → search(), get_passage()
  - Internet → web_search()
  - Client file → get_mandant_info()
  - Supplier registry → lookup_lieferant()
  - Notepad → update_mandant_memory()

Layer 3: THINKING PROCESS (Chain of Thought)
  "What do I have here?"
  "What do I know about this client?"
  "Is this document formally correct?"
  "Is anything unclear?"
  "How do I book this?"
  "What did I learn?"

Layer 4: EXAMPLE THOUGHT PROCESSES
  Phone bill with private share, restaurant receipt without occasion,
  invoice without tax ID, gas receipt, parking stub

Layer 5: THREE OUTCOMES
  booking_complete | clarification_needed | rejected
```

**Why it works:** The prompt encodes thinking, not knowledge. The reference books live in R2R collections — the agent looks things up like a human opens a book. Memory lives in the database. Web search is the last resort. That's the difference between "You are an expert accountant" and a production expert clone.

---

## 9. Shadow Deep Dive

### The Name

**Shadow** = RAG-based Active Learning. Internal name for the closed-source expert cloning engine.

### How It Works (Financial Trader Example)

```
INPUT:  Political news breaks (new tariff announcement)

EXPERT DOES:
  1. Opens Reuters, reads the headline
  2. Checks Bloomberg for affected sector indices
  3. Reads 3 analyst takes on Twitter/X
  4. Opens historical data — "what happened last time tariffs were announced?"
  5. Assesses risk-reward ratio
  6. Places trade: short automotive ETF, long defense stocks

Shadow CAPTURES:
  - Input: "tariff announcement" (categorized, embedded)
  - Process: Reuters → Bloomberg → analyst opinions → historical lookup → risk assessment
  - Output: specific trades with reasoning
  - Tools used: Reuters, Bloomberg, Twitter/X, historical DB, brokerage
  - Time spent per step, confidence level

AFTER 50 SIMILAR CASES:
  - CoT extracted: "When political event → check affected sectors → read analyst consensus
    → compare to historical similar events → assess risk → trade"
  - Tools: Bloomberg API, Reuters feed, brokerage API, historical market DB
  - Knowledge: historical market reactions to political events (R2R collection)
  - Case DB: 50 trades with full context as embeddings

WHEN NEW EVENT OCCURS:
  1. New event gets embedded
  2. 5 most similar past events retrieved from case DB
  3. Those exact trading decisions injected as few-shot examples
  4. Agent reasons with BOTH the general CoT AND specific precedents
```

### Why Shadow > Interview-Based Cloning

| Interview (open-source `/brain-clone`) | Shadow (closed-source) |
|---|---|
| One expert, one hour | 50 experts, thousands of cases |
| Expert describes how they think (aspirational) | System observes how they actually work (real) |
| Manual prompt writing | Auto-generated CoT from observation data |
| Static examples from memory | Dynamic few-shot from real case database |
| No improvement over time | Gets better with every case processed |
| Free | Paid SaaS |

### The Tesla Analogy

Tesla doesn't teach FSD by interviewing one driver about how they drive. They observe millions of drivers, extract the consensus driving behavior, and build a model that handles edge cases because it's seen real examples of every scenario.

Shadow does the same for knowledge work. Observe 50 accountants processing invoices. Extract the consensus. Build one agent that's better than any individual because it has seen all their cases.

---

## 10. Roadmap

### Now (April 2026)
- Agent2 framework open-sourced on GitHub
- MandantLink in testing with 5 tax firms
- Sachbearbeiter agent in production
- Shadow working internally

### Next (Q3 2026)
- Agent2 Cloud (managed hosting MVP)
- Shadow SaaS (observation-based cloning for first 3 verticals)
- Sachbearbeiter case study + HN launch
- First 100 GitHub stars

### Later (Q4 2026 - Q1 2027)
- Brain Clone Marketplace (pre-built expert templates)
- Multi-expert synthesis (consensus agents from multiple experts)
- Enterprise tier
- Second market beyond German accounting (US tax, legal, insurance)

---

## Sources

- [Apply to YC](https://www.ycombinator.com/apply/)
- [How to Apply to YC](https://www.ycombinator.com/howtoapply)
- [Y Combinator Application Guide 2026 (CapWave)](https://capwave.ai/blog/blog-how-to-apply-to-y-combinator)
- [YC Application Guide (Leland)](https://www.joinleland.com/library/a/yc-application)
- [YC Application Examples (Shizune)](https://shizune.co/yc-application-examples/how-far-along-are-you)
