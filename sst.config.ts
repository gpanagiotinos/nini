// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./.sst/platform/config.d.ts" />

/**
 * AWS deployment of Mpempe with SST v4.
 *
 * - Web: the Next.js app on Lambda and CloudFront, built with OpenNext.
 * - Supabase: the shared panagiotinos-com project. Its URL and publishable key
 *   are SST secrets, set per stage with `npx sst secret set`.
 * - Gemini: the API key that reads product pages, also an SST secret. It is
 *   only given to the server function, never to the browser.
 * - GitHub: an OIDC provider and a deploy role, so the GitHub Actions workflow
 *   deploys with short-lived credentials and no AWS keys are stored in GitHub.
 *
 * GitHub Actions deploys every push to main (.github/workflows/deploy.yml).
 * `npm run deploy` deploys from a computer with the gpanagiotinos AWS profile.
 * Production is served at https://mpempe.panagiotinos.com.
 */
export default $config({
  app(input) {
    return {
      name: "mpempe",
      removal: input?.stage === "production" ? "retain" : "remove",
      protect: ["production"].includes(input?.stage),
      home: "aws",
      providers: {
        aws: {
          // GitHub Actions gets credentials from the deploy role, not from a profile.
          profile: process.env.GITHUB_ACTIONS ? undefined : "gpanagiotinos",
          region: "eu-central-1",
        },
      },
    };
  },
  async run() {
    const supabaseUrl = new sst.Secret("SupabaseUrl");
    const supabasePublishableKey = new sst.Secret("SupabasePublishableKey");
    const geminiApiKey = new sst.Secret("GeminiApiKey");

    const web = new sst.aws.Nextjs("Web", {
      // Only production gets the custom domain. SST creates the ACM certificate
      // and the DNS records in the panagiotinos.com Route 53 zone of this account.
      domain:
        $app.stage === "production"
          ? {
              name: "mpempe.panagiotinos.com",
              dns: sst.aws.dns({ zone: "Z01954121L2F2FFT96Y5X" }),
            }
          : undefined,
      // Pinned to the OpenNext version that SST 4.17 is tested with. It supports Next.js 16.
      openNextVersion: "3.9.14",
      server: {
        // Adding a product downloads the shop page and then asks Gemini, which
        // can take longer than the default 20 seconds. CloudFront allows 60.
        timeout: "50 seconds",
      },
      environment: {
        NEXT_PUBLIC_SUPABASE_URL: supabaseUrl.value,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey.value,
        GEMINI_API_KEY: geminiApiKey.value,
      },
    });

    const deployRoleArn = $app.stage === "production" ? githubDeployRole().arn : undefined;

    return { url: web.url, deployRoleArn };
  },
});

/**
 * The only repository and branch that may deploy, in GitHub's immutable
 * subject format, which names the owner and the repository by name and id.
 * A renamed or recreated repository with the same name does not match.
 * `gh api repos/gpanagiotinos/mpempe/actions/oidc/customization/sub` shows the prefix.
 */
const GITHUB_DEPLOY_SUBJECT = "repo:gpanagiotinos@28587119/mpempe@1492803403:ref:refs/heads/main";

/**
 * Role that the GitHub Actions workflow assumes through OIDC. Only workflow
 * runs on the main branch of gpanagiotinos/mpempe receive a token that matches
 * the trust policy. The role has AdministratorAccess, because SST creates IAM
 * roles, Lambda functions, CloudFront, S3, Route 53 records and SSM
 * parameters, and a narrower policy breaks when SST adds a resource.
 *
 * The GitHub OIDC provider exists once per AWS account. The terrarium app
 * already created it, so this app looks it up instead of creating a second one.
 */
function githubDeployRole() {
  const github = aws.iam.getOpenIdConnectProviderOutput({
    url: "https://token.actions.githubusercontent.com",
  });

  const role = new aws.iam.Role("GithubDeployRole", {
    name: "mpempe-github-deploy",
    maxSessionDuration: 3600,
    assumeRolePolicy: aws.iam.getPolicyDocumentOutput({
      statements: [
        {
          actions: ["sts:AssumeRoleWithWebIdentity"],
          principals: [{ type: "Federated", identifiers: [github.arn] }],
          conditions: [
            { test: "StringEquals", variable: "token.actions.githubusercontent.com:aud", values: ["sts.amazonaws.com"] },
            { test: "StringEquals", variable: "token.actions.githubusercontent.com:sub", values: [GITHUB_DEPLOY_SUBJECT] },
          ],
        },
      ],
    }).json,
  });

  new aws.iam.RolePolicyAttachment("GithubDeployAdmin", {
    role: role.name,
    policyArn: "arn:aws:iam::aws:policy/AdministratorAccess",
  });

  return role;
}
