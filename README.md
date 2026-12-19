# Verve — Personal Finance & Health Intelligence Dashboard

AI-powered Personal Finance & Health Tracking Platform built for the **PromptWars Hackathon**.

> **"Track less manually. Understand more intelligently."**

## Architecture

- **Frontend (`src/`)**: React 19, Vite, TypeScript, Tailwind CSS v4, Recharts, PapaParse, Lucide icons.
- **Deterministic Analytics (`src/utils/analytics.ts`)**: Computes all financial totals, savings rates, monthly progressions, category breakdowns, health averages, and evidence indexes programmatically. The LLM is never relied upon for basic arithmetic.
- **Isolated Storage (`src/services/storage.ts`)**: Uses a `StorageAdapter` interface (`LocalStorageAdapter` default) so a database backend can replace `localStorage` without altering UI or analytics layers.
- **Backend AI Proxy (`server/index.mjs`)**: Express server exposing `/api/health`, `/api/ai/insights`, `/api/ai/chat`, and `/api/ai/year-in-review`. Reads `GEMINI_API_KEY` or `OPENAI_API_KEY` from `.env` (never exposed to frontend) and includes an evidence-grounded **Local Analytical Mode** fallback when no external key is set.

## Running Locally

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend AI Server: `http://localhost:3001`

To enable live LLM synthesis, copy `.env.example` to `.env` and add `GEMINI_API_KEY` or `OPENAI_API_KEY`.

## Testing & Build

```bash
npx tsc --noEmit
npm test
npm run build
```
