## 0) What you’ll build (one sentence)

A **self‑guided lab** where you click through **seven phases**, watching the data transform: **Ingest → Normalize → Facts → Chunk & Embed → Retrieve → Plan & Tools → Final Answer & Logs**.

---

## 1) Project layout (high level)

**App shell**

* **App Router** with one top‑level “Lab” route that uses **Tabs/Stepper** to move through phases. (Use shadcn/ui primitives; they sit on Radix.) ([Shadcn UI][5])
* **Tailwind v4** theme tokens for a clean educational look (CSS‑first `@theme`), no config file required. ([Tailwind CSS][4])

**Suggested folders**

* `app/` — routes and server handlers.
* `app/lab/` — the didactic lab UI (one page with tabs or multiple subroutes).
* `components/` — shadcn/ui building blocks (Cards, Tabs, Accordion, Table, Badge, Alert, Progress, Dialog). ([Shadcn UI][10])
* `lib/` — pure functions for parsing, chunking, similarity, and a thin **AI service** wrapper (no vendor code here; only calls into AI SDK). ([Vercel][11])
* `state/` — React context for in‑memory store; optional LocalStorage persistence.
* `content/` — explanatory strings/MDX used by the lab to narrate each step.
* `types/` — Type descriptions for data shapes (events, facts, chunks, runs).

> **No database:** all data lives in a single React state tree (with optional LocalStorage persistence). The point is to *see* the transformations, not deploy infra.

---

## 2) Data model (in React state) — minimal but LLM‑friendly

The store contains five logical “spaces”. (Your agent will implement as a single context or a module with setters/getters.)

1. **Raw**

   * **`events[]`**: immutable entries. Each has: id, occurredAt, actor (user/device/system), type (e.g., `doc_uploaded`, `mood_logged`), and payload (opaque JSON).
   * **`documents[]`**: pointers to user‑provided files/text (id, title, mime, uri/blobRef, sha256, docType, tags).

2. **Normalized**

   * **`measurements[]`**: userId, observedAt, kind (sleep, steps, mood…), value, unit, source.
   * **`profile`**: goals\[], constraints (allergies, diet), preferences.

3. **Facts (current state)**

   * **`facts.userDaily[]`**: per‑day aggregates (day, sleepHours, steps, moodAvg).
   * **`facts.snapshot`**: compact “at‑a‑glance” object used by the LLM (last‑7d stats, goals, constraints, asOf).

4. **Semantic (RAG)**

   * **`chunks[]`**: for each document: chunkIndex, content (plain text), metadata (page, section, date), **embedding** (vector array).
   * **`retrieval.lastQuery`**: what you searched, the top‑K matches, and why (scores).

5. **LLM Ops**

   * **`llm.runs[]`**: every model call with: startedAt, model id, **plan** (tool sequence), **toolsCalled\[]** (name, args, duration), retrievedChunkIds, output (text + JSON), streaming deltas (for the UI), token/cost/latency, and **feedback** (thumbs up/down + note).

> This mirrors the “events → facts → semantic → tools → logs” shape models work best with. You’ll never expose PII to embeddings; PII (like name/email) lives only in a separate `profile` object used for UI.

---

## 3) The seven phases (what each screen shows and does)

> Each phase is a **Card** with:
> **(a) What you’ll see**, **(b) What happens when you click**, **(c) What gets written to state**, **(d) A “why this matters” explainer block** (text your agent will render).

### Phase 1 — **Ingest**

* **See:** Dropzone + textarea. Metadata form (title, type).
* **Click:** “Add to Event Log”.
* **State writes:** one `events` item (`doc_uploaded` or `note_captured`) + one `documents` item.
* **Explainer:** “We store the truth as immutable events so we can recompute later without losing history.”

### Phase 2 — **Normalize**

* **See:** A preview of the raw payload, plus a mapping panel (e.g., “this looks like a lab value → measurement”).
* **Click:** “Extract Measurements” (for numbers, dates) and “Update Profile” (for goals/constraints).
* **State writes:** `measurements[]` entries and/or `profile` update, plus an `events` item (`facts_derived`).
* **Explainer:** “We turn messy inputs into typed rows; models prefer labeled facts to free text.”

### Phase 3 — **Facts**

* **See:** A small table of past 7 days + a compact **Snapshot** card (sleep avg, steps, mood, goals, constraints).
* **Click:** “Compute Daily Aggregates”.
* **State writes:** `facts.userDaily[]` for the selected range and `facts.snapshot`.
* **Explainer:** “Snapshots give the model fast, low‑token access to status; we still keep events for reproducibility.”

### Phase 4 — **Chunk & Embed**

* **See:** Document text split into chunks with page/section tags; a visual map of vector magnitudes.
* **Click:** “Chunk” then “Generate Embeddings”.
* **State writes:** `chunks[]` with content, metadata, and **embedding vectors** generated via **AI SDK `embed`/`embedMany`** using your chosen provider (OpenAI is fine). ([v5.ai-sdk.dev][9], [AI SDK][12])
* **Explainer:** “Embeddings turn text into numbers so we can retrieve semantically similar passages later.”

### Phase 5 — **Retrieve**

* **See:** A query box + filters (by doc type/date). A ranked list of matched chunks with **scores** and **citations** (doc title, page).
* **Click:** “Run Retrieval”.
* **State writes:** `retrieval.lastQuery` including query text, filters, top‑K chunk refs, and scores.
* **Explainer:** “We do hybrid retrieval: keyword + vectors + filters. Then we trim to a small, cited evidence pack.”

### Phase 6 — **Plan & Tools (LLM)**

* **See:** A side‑by‑side console: **Plan** (JSON showing which tools the model will call) and a **Tool Call Timeline** (with status badges).
* **Click:** “Generate Plan & Run Tools”.
* **Behavior:** Use **AI SDK v5 `streamText`** with **tools** to (a) fetch **Snapshot**, (b) fetch **Timeline**, (c) fetch **Evidence Pack** (constructed from `retrieval.lastQuery` or by topic). Show agent **steps** as they stream (AI SDK v5 supports typed messages, data parts, and SSE). ([Vercel][7])
* **State writes:** `llm.runs[]` with the structured plan, tool calls, raw request/response metadata (AI SDK v5 exposes raw chunks & requests), and the final message. ([Vercel][7])
* **Explainer:** “We don’t let models query the DB directly. They call 3 narrow tools that return small, labeled JSON views.”

### Phase 7 — **Answer & Feedback**

* **See:** Final answer with a fixed template: **Findings → Recommendation → Citations** (chunk ids). A toggle to reveal **prompt + messages** (UI vs model message distinction) and **token/cost**. (AI SDK v5 introduced a clear separation between **UIMessage** and **ModelMessage** and supports persistence hooks.) ([Vercel][7])
* **Click:** “Thumbs up/down” and optional note.
* **State writes:** append feedback to the latest `llm.runs[]`.
* **Explainer:** “Feedback closes the loop; you’d use this later for evaluation, tuning, or RLAIF.”

---

## 4) The three **LLM tools** you’ll expose (concept + contract)

> The agent should implement these as **server route handlers** returning **small JSON** bundles (no SQL here, just reading from the in‑memory store). Tools are registered with **AI SDK v5 tools interface**; v5 names schemas as **`inputSchema`** and supports lifecycle hooks. ([Vercel][7])

1. **get\_user\_snapshot(userId)**

   * Returns: goals, constraints, last‑7d aggregates (sleep/steps/mood), “asOf”.
   * Size target: ≤ 2 KB.

2. **get\_user\_timeline(userId, days)**

   * Returns: 2–3 series only (sleep/mood/steps) + notable events within the window.
   * Size target: ≤ 200 points total.

3. **get\_evidence\_pack(userId, topic, k)**

   * Returns: 3–8 chunks from `chunks[]` filtered by owner & topic, each with a **one‑sentence blurb**, citation (doc id, page), and freshness.

> Why: These match how models reason. You compress state into **snapshot/timeline/evidence** instead of exposing schema details.

---

## 5) How the **AI** part fits (without writing code)

* **Provider & models:** Use **AI SDK v5** with the **OpenAI provider** (or any). You’ll use:

  * **Text**: `streamText` for multi‑step reasoning + streaming UI. ([AI SDK][8])
  * **Embeddings**: `embed` / `embedMany` to vectorize chunks and queries. ([v5.ai-sdk.dev][9], [AI SDK][12])
  * **Providers:** `@ai-sdk/openai` (docs show setup and model selection). ([AI SDK][13])
  * **Optional:** Global provider strings (e.g., `openai/gpt-4o`) and **AI Gateway** later. ([Vercel][7])

* **Loop control:** Use AI SDK v5’s **agentic loop control** primitives (e.g., stop after the 3 tools, compress context if >10 messages). ([Vercel][7])

* **Streaming & message types:** Use **SSE** streaming and AI SDK v5 **UIMessage/ModelMessage** separation so the UI can render partial steps and then persist the *UI* messages (as the source of truth). ([Vercel][7])

* **Validation:** Describe tool inputs/outputs with **Zod 4** (v5 supports it) to keep tool I/O predictable. ([Vercel][7])

---

## 6) Retrieval & scoring (in memory)

* **Chunking policy:** prose chunks \~400–800 tokens, overlap \~60–80; tables = one row per chunk. (This is implemented as a pure function in `lib/`.)
* **Embeddings:** call **`embedMany`** for chunks; call **`embed`** for user queries. ([AI SDK][12], [v5.ai-sdk.dev][9])
* **Similarity:** cosine similarity in a pure function; return top‑K with scores.
* **Filters:** restrict to current user + doc type/date.
* **Evidence pack:** write a blurb per chunk (one sentence) and attach citation + freshness days.

---

## 7) Screens and components (what your agent should build)

* **Top navigation**: “Lab”, “Runs”, “About”.
* **Lab screen**: **Stepper** (or Tabs) with 7 phases. Each phase has:

  * **Left column**: inputs, buttons, and outputs for that phase.
  * **Right column**: a **Didactic Panel** with:

    * **“What’s happening”** (2–3 bullets)
    * **“What the LLM will consume”** (show the shape in words)
    * **“Why it matters”** (1–2 bullets)
* **Runs screen**: a list of `llm.runs[]` with filters; detail view shows plan → tool calls → final answer → feedback; include a tab to view the **raw request/response** since AI SDK v5 exposes them. ([Vercel][7])
* **About screen**: glossary (Events, Facts, Chunks, Embeddings, Tools, Snapshot, Timeline, Evidence Pack).

> **UI primitives to use**: Card, Tabs, Accordion, Alert, Badge, Progress, Table, Dialog, Toast/Sonner (shadcn recommends `sonner` for toasts in newer stacks). ([Shadcn UI][5])

---

## 8) Didactic content blocks (copy for the UI)

Your agent should include short, reader‑friendly blocks; examples:

* **Events (Phase 1):** “An event is an immutable record of something that happened. We keep the raw payload so we can reinterpret it later if our parsing improves.”
* **Facts (Phase 3):** “Facts are precomputed summaries (e.g., last‑7d sleep) that the model can read quickly and cheaply.”
* **Embeddings (Phase 4):** “Embeddings map text to numbers. Similar ideas land near each other in vector space.”
* **Tools (Phase 6):** “Rather than letting the model query arbitrary data, we give it three narrow tools that return small, labeled JSON views: `snapshot`, `timeline`, `evidence_pack`.”
* **Citations (Phase 7):** “Every claim should link to chunks from your sources. Click to open the cited chunk.”

---

## 9) State transitions & persistence

* **Single source of truth:** a central React context that stores the five spaces (Raw, Normalized, Facts, Semantic, LLM Ops).
* **Persistence:** optional LocalStorage snapshot so you can refresh the page mid‑lab.
* **Reset:** a “Reset Lab” action that clears all state.

> AI SDK v5’s chat state can be **decoupled** and integrated with external stores if you later try Zustand/Redux; for this lab, keep it simple. ([Vercel][7])

---

## 10) Observability you should surface

* **LLM run panel**: timestamps, model id, tokens/cost (if provided by the provider), duration per step, tool inputs/outputs, and the **exact citations** used.
* **Retrieval debug**: show similarity scores, why a chunk was included, filters applied.
* **Diffs**: when you recompute facts, show before/after.

AI SDK v5 lets you **access raw request/response** and **raw streaming chunks**; expose a toggle for advanced view. ([Vercel][7])

---

## 11) Accessibility & performance notes

* **Radix primitives** (under shadcn) give you accessible components out of the box; import from the consolidated **`radix-ui`** package to keep versions consistent. ([Radix UI][6])
* **Tailwind v4** reduces config overhead; define tokens via `@theme` and keep a small palette. ([Tailwind CSS][4])
* Prefer **server route handlers** for tool endpoints and keep the client light; AI SDK v5 runs over **SSE** for robust streaming. ([Vercel][7])

---

## 12) What your coding agent should deliver (checklist)

**Scaffolding**

* Next.js 15.4.x with React 19.1, Tailwind v4, shadcn/ui components initialized; migrate imports to **`radix-ui`** per docs. ([Next.js][1], [React][3], [Tailwind CSS][4], [Shadcn UI][5])
* Vercel AI SDK v5 with **OpenAI provider** wired. Create a simple **AI service** wrapper exposing: `generateText`, `streamText`, `embed`, `embedMany`. ([Vercel][7], [AI SDK][13], [v5.ai-sdk.dev][9])

**State & types (no DB)**

* Implement a central state tree with the five spaces and pure update functions.
* Implement optional LocalStorage persistence and a “Reset Lab” action.

**Lib functions (pure)**

* Parser that converts event payloads/documents into `measurements` & `profile`.
* Aggregator that computes `facts.userDaily[]` and `facts.snapshot`.
* Chunker with configurable size/overlap; metadata capture (page/section/date).
* Embedding functions that call AI SDK’s `embed`/`embedMany`; store vectors on chunks. ([v5.ai-sdk.dev][9], [AI SDK][12])
* Similarity scorer (cosine), hybrid retriever (keywords + vectors + filters).
* Evidence pack builder that writes blurbs + citations + freshness.

**Tool endpoints (server)**

* `/api/tools/get_user_snapshot` — returns the compact snapshot.
* `/api/tools/get_user_timeline` — returns selected series for N days.
* `/api/tools/get_evidence_pack` — returns top‑K chunks with blurbs + citations.
* Each validates inputs/outputs (Zod 4) and logs timing. ([Vercel][7])

**LLM run orchestration**

* A function that:

  1. generates a **plan** (list of tool calls),
  2. runs **`streamText`** with **tools** registered,
  3. streams updates to the UI (plan step started/completed),
  4. stores a `llm.runs[]` record including raw request/response for the advanced view. ([Vercel][7])

**UI (shadcn/ui)**

* A **Lab** page with a **Stepper/Tabs** for the 7 phases.
* Each phase card shows inputs, “Run” button, outputs, and a **Didactic panel** with the explainer text.
* A **Runs** page listing past runs with a detail drawer (plan → tools → output → feedback).
* A **Retrieval debug** drawer showing chunk scores and filters.
* A **Citations** popover that opens the underlying chunk with highlighted text.

**Content**

* Fill `content/` with explainer strings provided above (expand with your own).
* Provide glossary entries for Events, Facts, Snapshot, Timeline, Chunk, Embedding, Evidence, Tool.

**QA scenarios**

* Run through two canned scenarios:

  * “Upload a lab PDF, extract LDL reading, ask for lunch advice.”
  * “Paste a journal note, extract goals, ask for a 7‑day habit.”
* Validate: snapshot size ≤ 2 KB; evidence ≤ 8 chunks; citations always present.

---

## 13) Why this plan works

* It models **exactly** how production AI apps behave (even though you’re using in‑memory state), so you’ll see every transformation.
* It uses the **current stack defaults** (Next.js 15.4, React 19, Tailwind v4, shadcn on `radix-ui`, AI SDK v5) so the APIs and component patterns match what’s documented today. ([Next.js][1], [React][3], [Tailwind CSS][4], [Shadcn UI][5], [Radix UI][6], [Vercel][7])
* The **three‑tool pattern** (snapshot, timeline, evidence) makes data easy for LLMs to consume, keeps prompts small, and teaches you *why* RAG + tools beats “just query the DB.”