# Calorie Tracker Mobile (Expo)

Standalone React Native + Expo app with bundled Supabase edge functions and migrations.

## Setup

1. Copy `.env.example` to `.env` and set Supabase values.
2. Install dependencies: `npm install`.
3. Run checks/start:
   - `npm run typecheck`
   - `npm run start`

## Supabase Backend (Bundled)

This repository now includes:
- `supabase/functions/analyze-food`
- `supabase/functions/log-client-error`
- `supabase/migrations/*`

To deploy backend changes:
1. `supabase db push`
2. `supabase functions deploy analyze-food`
3. `supabase functions deploy log-client-error`

## AI Photo Analysis (OpenRouter)

Food photo analysis runs in the Supabase Edge Function `analyze-food` and calls OpenRouter.

- Default model: if `OPENROUTER_MODEL` is not set, the backend uses `openrouter/free`.
- Paid models: set `OPENROUTER_MODEL` to any paid OpenRouter model you want and add credits to your OpenRouter account.

Set Supabase Edge Function secrets:
- `OPENROUTER_API_KEY` (required)
- `OPENROUTER_MODEL` (optional)
- `OPENROUTER_SITE_URL` (optional; sent as `HTTP-Referer` when not localhost)
- `OPENROUTER_SITE_NAME` (optional; sent as `X-Title`)

Example:
```sh
supabase secrets set \
  OPENROUTER_API_KEY="or-xxxxx" \
  OPENROUTER_MODEL="openai/gpt-4o-mini" \
  OPENROUTER_SITE_URL="https://your-domain.example" \
  OPENROUTER_SITE_NAME="Calorie Tracker"
```

Then redeploy:
```sh
supabase functions deploy analyze-food
```

Client toggle (optional):
- Set `EXPO_PUBLIC_ENABLE_AI_PHOTO_ANALYSIS=false` to disable the photo-analysis UI.

## Notes

- Uses `expo-router` for navigation.
- Shared schemas are vendored in `src/shared`.
- The Add Meal flow handles app rate-limit and provider rate-limit responses.
