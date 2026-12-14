# Mpempe

Mpempe ("μπεμπέ" is Greek for baby) is a shared baby wishlist for two parents. You paste the link of a product you like, and the app reads the product page: name, price, image and the specifications that matter, such as the folded size of a stroller. It then checks every product against your own requirements, for example "the folded stroller fits in the trunk of our car" or "the car seat is i-Size". A newborn checklist shows what is still missing. The interface is available in English and Greek and installs on the phone home screen.

## How a Product Is Read

1. The server downloads the shop page and reads the product data that shops publish for search engines (schema.org JSON-LD and Open Graph tags). This gives the name, brand, price and image without any AI.
2. Google Gemini (`gemini-3.5-flash-lite`) reads the visible text of the page and returns the specifications as JSON that must match a fixed schema (`src/lib/specs.ts`). When a shop blocks the server's download, Gemini opens the link itself with its URL context tool.
3. The checks in `src/lib/checks.ts` are plain code, not AI. They compare the specifications with the requirements of the list, so the same values always give the same result and cost nothing.

Members can correct every value. A value entered by a member is kept when the page is read again.

The cost stays small. Each read sends at most 20,000 characters of page text, thinking is set to its lowest level, and every user has a daily limit of AI reads (`AI_DAILY_READS`, 40 by default). Without a Gemini key the app still works and reads only the shop's published data.

## Security

- The server downloads links that members paste. `src/lib/page/fetch.ts` refuses every connection to a private IP address inside the connection's own DNS lookup, so the address that was checked is the address that is used, also after redirects. Each download has a time and size limit.
- The page HTML is parsed in one linear pass with htmlparser2, so a page built to slow the parser down cannot block the server.
- Row level security in Postgres limits every query to the lists the user is a member of. Column grants limit which columns a member can change, so the keys that decide access cannot be rewritten through the Data API. A list is joined only through its invite link, which holds 128 random bits.
- A user can create at most 3 lists and has a daily limit of AI reads.
- Sign-in calls Supabase Auth from the browser, so Supabase's rate limits per IP address apply to each visitor.
- The Gemini key is an SST secret that only the server function receives.
- The deploy workflow runs the checks in a job without access to the AWS token, installs packages without install scripts in the deploy job, and pins its actions to commits.

## Stack

- Next.js 16 (App Router, Server Actions) with Tailwind CSS 4, in the same setup as the terrarium app.
- Supabase for the sign-in code by email and the Postgres database. The project is shared with other apps, so all tables are in the `baby` schema.
- AWS (Lambda and CloudFront through OpenNext), deployed with SST v4 and GitHub Actions.

Every page is prerendered at build time and served by CloudFront. The browser reads the data directly from Supabase with the user's session, and all writes go through Server Actions.

## Local Development

Requirements: Node 22 (`nvm use`) and Docker.

1. Install dependencies with `npm install`.
2. Start the local database and auth with `npm run db:start`. It applies the migrations in `supabase/migrations`. This project uses ports 556xx, so it can run next to other local Supabase projects.
3. Create `.env.local` with the variables below. `npx supabase status` prints the local publishable key.
4. Run `npm run dev` and open http://127.0.0.1:3000.

Create a local account in Supabase Studio (http://127.0.0.1:55623) under Authentication > Users > Add user, because the app has no sign-up. The sign-in code arrives in the local mail catcher at http://127.0.0.1:55624.

## Environment Variables

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase API URL. Locally `http://127.0.0.1:55621`. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key. |
| `GEMINI_API_KEY` | Google Gemini API key. Optional. Without it, no specifications are read. |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-3.5-flash-lite`. |
| `AI_DAILY_READS` | Optional. AI page reads per list and day, 40 by default. |

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Development server. |
| `npm run build` | Production build. |
| `npm test` | Unit tests for the checks and the page reader. |
| `npm run lint` | ESLint. |
| `npm run db:start`, `npm run db:stop` | Local Supabase. |
| `npm run deploy` | Deploys the production stage to AWS with SST from this computer. Pushes to main deploy through GitHub Actions. See `PLAN.md`. |

## Project Structure

| Path | Content |
| --- | --- |
| `src/app/[lang]/(app)` | The signed-in screens: Wishlist, Item, Checklist, Settings. |
| `src/app/[lang]/login`, `join` | Sign-in with a code, and joining a list through an invite link. |
| `src/app/actions` | Server Actions for all writes. Each one validates its input with zod and runs as the signed-in user. |
| `src/lib/page` | Safe download of shop pages and parsing of their product data. |
| `src/lib/gemini.ts`, `read-product.ts` | The AI reading and how it is combined with the shop's data. |
| `src/lib/checks.ts`, `requirements.ts`, `specs.ts` | Specifications, requirements and the checks. |
| `src/lib/catalog.ts` | Categories and the newborn checklist. |
| `src/i18n` | The English and Greek dictionaries. |
| `supabase/migrations` | Database schema (`baby`) and row level security policies. |
| `sst.config.ts` | AWS deployment and the GitHub deploy role. |
