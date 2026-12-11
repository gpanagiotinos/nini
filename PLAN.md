# Plan

## Phase 1: Shared Wishlist (built 2026-12-11)

- Sign-in with a one-time code by email. Accounts are by invitation.
- A list shared by its members, joined through an invite link that a member can renew.
- Adding a product from a link: the shop's published product data, then the specifications read by Gemini.
- Specification checks per list: trunk size for strollers, maximum stroller weight, one-piece fold, i-Size and ISOFIX for car seats, and a budget per category.
- A newborn checklist that shows which entries a product covers.
- Status per item (wanted, bought, gift), priority, notes and manual corrections of every value.
- English and Greek.

A security review on 2026-12-11 led to column grants, a daily AI limit per user, a limit of 3 lists per user, a DNS lookup that refuses private addresses on every connection, an HTML parser in linear time, sign-in from the browser, security headers and a split deploy workflow.

Tested locally on 2026-12-11 with two accounts: sign-in, creating and joining a list, adding a product from a real shop link without an AI key, editing specifications, the checks, reading a page again, and row level security for a user who is not a member. Not tested yet: the Gemini reading, because no key was configured. Test it on the first deployment with a few product pages.

## Deployment

The app runs on AWS in eu-central-1 (Frankfurt), deployed with SST v4 from the `gpanagiotinos` AWS profile, and uses the shared Supabase project `panagiotinos-com`. That project also serves the finance app, the personal website and the terrarium app, so Nini follows the same rules as terrarium:

- All its tables are in the `baby` schema. Nothing touches `public` or `auth.users`.
- Its migrations stay in this repository and are applied with `psql`, not with `supabase db push`.
- Sign-ups stay disabled on the project. Accounts are by invitation.

### Steps

1. Apply the schema to `panagiotinos-com`: `psql "<connection string>" -f supabase/migrations/20261211000000_baby_schema.sql`. The connection string is in the Supabase dashboard under Connect.
2. In the Supabase dashboard, open Settings > API (Data API) and add `baby` to "Exposed schemas". Without it every request fails with `PGRST106 Invalid schema: baby`.
3. In Authentication > Emails > Templates > Magic Link, add the code to the existing template and keep the existing link, so the other apps still work. For example, add `<p>Your sign-in code: <strong>{{ .Token }}</strong></p>` above the link. `supabase/templates/magic-link.html` shows the local version.
4. Create a Gemini API key in Google AI Studio. With a free-tier key, Google may use the requests to improve its products. Only public product pages are sent, so this is acceptable. A paid-tier key is not used for that and costs a fraction of a cent per product.
5. Set the SST secrets for the production stage:
   - `AWS_PROFILE=gpanagiotinos npx sst secret set SupabaseUrl <project URL> --stage production`
   - `AWS_PROFILE=gpanagiotinos npx sst secret set SupabasePublishableKey <publishable key> --stage production`
   - `AWS_PROFILE=gpanagiotinos npx sst secret set GeminiApiKey <key> --stage production`
6. Replace `REPOSITORY_ID` in `GITHUB_DEPLOY_SUBJECT` (sst.config.ts) with the id of the GitHub repository (`gh api repos/gpanagiotinos/nini --jq .id`). Check the prefix with `gh api repos/gpanagiotinos/nini/actions/oidc/customization/sub`.
7. Deploy once with `npm run deploy`. Afterwards, check with `curl -sI https://nini.panagiotinos.com/en/login` that the security headers from next.config.ts arrive through CloudFront. Production is served at https://nini.panagiotinos.com. SST creates the certificate and the DNS records in the Route 53 zone of the same account, and the role `nini-github-deploy`, whose ARN it prints as `deployRoleArn`. The GitHub OIDC provider already exists, because the terrarium app created it.
8. Store the role ARN as a repository variable: `gh variable set AWS_DEPLOY_ROLE_ARN --body <deployRoleArn> -R gpanagiotinos/nini`. From then on every push to main deploys through GitHub Actions.
9. Apply every later migration with `psql` before pushing the app version that uses it.

### Inviting a User

1. In Authentication > Users, choose "Add user" and "Create new user" with "Auto confirm user". A person who already has an account in the shared project needs nothing.
2. The person opens https://nini.panagiotinos.com and signs in with the code from the email.
3. To share a list, a member copies the invite link from Settings and sends it.

## Ideas for Later

- Price tracking: read the page again on a schedule and show price changes.
- Compare two or three products of the same category side by side.
- A gift link for family, showing the wanted items without the notes.
