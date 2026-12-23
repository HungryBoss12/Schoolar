# Schoolar

Certified student tutors can offer one-hour lessons. School staff can run supervised, in-person IELTS mocks with digital answer sheets.

## Local setup

Use Node.js 24 LTS and npm. The app uses Next.js 16, React 19, TypeScript and Node's built-in SQLite driver.

```sh
npm ci
npm run dev
```

Visit http://localhost:2332. The commands `npm run dev`, `npm start`, and `npm run worker:dev` share port 2332, so run one at a time.

Account and exam data persist in `data/schoolar.db`. Set `SCHOOLAR_DB` to change the path. Use the same setting for the admin script and create the destination directory first.

## School administrator

1. Register your staff account in the app.
2. Verify the account in person. From the project root on the host, run `npm run admin -- staff@example.org` with the actual registered address. Refresh the app.
3. Review tutor applications in Dashboard. Check the external certificate with the issuer before approval. Treat submitted links as untrusted.
4. Under IELTS mock tests, schedule a sitting with the local start time, room and seat count. Select a seat and enter a registered student's email. Verify identities and seat numbers in the room before starting.

## Running a sitting

Supply the question papers and play the listening recording in the room. Students sign in on their devices and open IELTS mock tests. The administrator starts and advances the whole room manually. Starting locks the seating plan. The schedule alone does not start a test.

Listening and reading have 40 numbered fields each. Writing has two tasks. Students can save drafts, check the save indicator and submit early. Submitted answers lock immediately. At the deadline or when the administrator advances, only the last saved answers count. Students need a working network connection. The page checks for changes every five seconds.

Speaking takes place with the examiner in person. After finishing, open the seating chart and choose a seat to review saved responses. Grading is manual and outside the app. No test content, audio recording, automatic scores or score coaching are included.

## Lessons

The application collects a public subject, certificate title, description, USD hourly rate and recurring daily availability in UTC. Students see local times for the next 14 days. After booking, both accounts can see each other's email on their dashboard to arrange the meeting and payment directly. There is no online payment flow.

The four sample tutors, portraits, ratings and review counts are illustrative. Their bookings are demos. Set `HIDE_SAMPLES=1` before starting the service for a school.

## Verification and hosting

```sh
npm run build
npm test
npm start
```

The tests run TypeScript and a headless Chromium integration test on port 3192 against a temporary database. Set `CHROME_PATH` if Chromium is installed somewhere other than /usr/bin/chromium.

Use HTTPS and a single persistent Node host with a private writable data directory. Back up SQLite with its online backup facilities. Keep the database and its WAL files out of public folders. This is a first version for supervised use. Before broader rollout, add school identity verification or SSO, login rate limits and recovery, set policies for student data and contact sharing, and load-test the intended class size.

## Cloudflare Workers

Schoolar can also run as a single Worker. Next.js exports the public interface to `out/`. The Worker serves its files and routes `/api/*` to one SQLite-backed Durable Object named `schoolar`. Its database starts empty and persists across deployments. Local Node, Wrangler and deployed databases are independent. No local student records or secrets are uploaded.

Use Node.js 24 and run `npm ci`. Then run these commands as needed.

| Command | Purpose |
| --- | --- |
| `npm run worker:dev` | Build and serve locally with Wrangler |
| `npm run worker:build` | Produce the static app |
| `npm run worker:test` | After the Worker build, exercise the Worker in a fresh local test database with Chromium |
| `npx wrangler deploy --dry-run` | Check the built assets and Worker bindings without uploading |
| `npm run deploy` | Rebuild and deploy to the configured Cloudflare account |

Authenticate with `npx wrangler login` on your own computer, or configure `CLOUDFLARE_ACCOUNT_ID` and a narrowly scoped `CLOUDFLARE_API_TOKEN` with Workers Scripts Edit access to the intended account. Wrangler prints the workers.dev URL on deployment. Ensure the account has a workers.dev subdomain and no unrelated Worker named `schoolar`. The included migration creates the School class on the first deployment. Preserve the binding, class, instance name and migration history on redeployment. To disable demo data add `"vars": { "HIDE_SAMPLES": "1" }` to wrangler.jsonc and redeploy.

### Worker administrator setup

Register and verify the intended staff account first. The admin setup endpoint is disabled unless a secret is explicitly configured. Run the following in a private shell with Wrangler authenticated, replacing the origin and email. Do not commit the temporary secret. Delete it after setup, including if the promotion fails.

```sh
export ADMIN_SETUP_TOKEN="$(openssl rand -hex 32)"
printf '%s' "$ADMIN_SETUP_TOKEN" | npx wrangler secret put ADMIN_SETUP_TOKEN
npm run worker:admin -- https://schoolar.example.workers.dev staff@example.org
npx wrangler secret delete ADMIN_SETUP_TOKEN
unset ADMIN_SETUP_TOKEN
```

Use the main account URL and refresh the dashboard after promotion. Before using real student data, verify the school’s identity, privacy and backup requirements and test CPU limits for password hashing and simultaneous submissions on the chosen Workers plan.

### GitHub Actions deployment

Add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as GitHub Actions repository secrets. Under **Actions → Deploy Schoolar to Cloudflare**, select **Run workflow** on `main`. The job builds the Worker, checks Wrangler bindings, runs Chromium against local Cloudflare storage and publishes using the secrets. Changes to the workflow file itself on main also trigger this job. See the **Publish the Worker** log for the URL.

## Production Supabase storage

The deployed Worker uses Supabase Postgres for the eight application tables. The School Durable Object serializes requests and uses SQLite as a local query cache. It checks the Postgres revision before each request and commits changed rows atomically. The initial import runs only at revision zero. Production signup and login use Supabase Auth. The schoolar-auth Edge Function handles password migration for legacy accounts. Existing users migrate on their first successful password login, preserving IDs and active sessions. Schoolar retains its opaque session cookies. New email accounts must confirm their email before login. Set the Supabase Auth Site URL and allowed redirect URL to https://schoolar.javazbek80.workers.dev/ and configure production SMTP. Google login uses PKCE and requires a Google OAuth web client with https://fzlawmxazlqcbmwvuzpm.supabase.co/auth/v1/callback as its authorized redirect URI. Enter the client ID and secret in the Supabase Google provider settings. Local tests use SQLite authentication.

The migration in supabase/migrations creates the tables and a restricted RPC. The Worker secret SUPABASE_SYNC_SECRET must match the SHA-256 hex digest stored in schoolar_private.sync.secret_hash. The production secret is provisioned separately in Cloudflare. Keep it out of Git. Local Node and local Wrangler tests use isolated SQLite unless configured for Postgres.

This design targets one school. Writes compare snapshots and cold starts reload the tables, so check class-size performance as records accumulate.
