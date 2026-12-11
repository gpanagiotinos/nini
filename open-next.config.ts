/**
 * OpenNext build settings, read by `sst deploy` when it builds the Next.js app.
 *
 * The server function streams its response. Without streaming, the Lambda
 * buffers the whole page until every Supabase query has returned, so the
 * Suspense skeletons never reach the browser and the first paint waits for
 * the slowest query. With streaming, the shell and skeletons arrive first and
 * the data follows in the same response.
 *
 * The @opennextjs/aws package is not a project dependency (SST runs it with
 * npx), so this file does not import its OpenNextConfig type.
 */
const config = {
  default: {
    override: {
      wrapper: "aws-lambda-streaming",
    },
  },
};

export default config;
