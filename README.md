# StudyGenius AI — FUGUS 2026/2027

A Vercel-ready, mobile-friendly multi-page learning platform for Federal University Gusau students.

## Included
- Student registration and login (username + password)
- Faculty/programme selection, 2026/2027 session validation
- Special free access for the Medicine & Surgery group requested by the owner
- AI tutor, summaries and intensive learning pages
- Department-specific timed objective tests (10/20/30/50 questions; 10/20/30/60 minute limits) and department leaderboard
- Bank-transfer payment instructions and WhatsApp receipt handoff
- One-time access-code generation and redemption
- Admin dashboard, student list, manual access grants and quiz question creation
- Light/dark mode

## Important setup before the website can work fully

The HTML pages can be previewed, but student accounts, subscriptions, quizzes, AI and admin tools need the backend services configured.

### 1. Create the Supabase database
1. Open https://supabase.com/ and create a project.
2. In the Supabase dashboard, open **SQL Editor**.
3. Open `supabase/schema.sql` from this project, copy all its contents, paste into SQL Editor and run it.
4. Open **Project Settings → API** and copy the Project URL and the **service_role/secret key**.
5. The service-role key is a secret. Never paste it into any HTML or frontend JavaScript.

The application calls Supabase only from Vercel API routes. Tables have Row Level Security enabled and direct browser grants revoked.

### 2. Add Vercel environment variables
In Vercel:
1. Open your `studygenius` project.
2. Open **Settings → Environment Variables**.
3. Add these variables for Production (and Preview/Development if you use them):
   - `SUPABASE_URL` = your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase service role/secret key
   - `SESSION_SECRET` = a long random secret (at least 32 characters)
   - `ADMIN_PASSWORD` = a strong private admin password
   - `GROQ_API_KEY` = your Groq API key
   - `GROQ_MODEL` = `openai/gpt-oss-120b`
4. Save, then redeploy the project.

Admin login:
- Username: `administrator`
- Admission number: `1234`
- Password: the private value you set in `ADMIN_PASSWORD`

The admission number is an identifier, not a secure password. Keep the separate admin password secret.

### 3. Configure the AI
1. Open https://console.groq.com/ and create an account/API key.
2. Add the key to Vercel as `GROQ_API_KEY`.
3. The project uses Groq's OpenAI-compatible chat completions API and defaults to `openai/gpt-oss-120b`.
4. Free access is subject to Groq's current model availability and rate limits; it is not unlimited or guaranteed forever.

### 4. Deploy to your existing Vercel project
1. Download and extract this ZIP.
2. Upload/replace the project files in your existing GitHub repository named `studygenius`.
3. Commit the changes to the branch connected to Vercel (usually `main`).
4. Vercel should deploy automatically. If not, open Deployments and choose Redeploy.

Do not upload `.env` files or API keys to GitHub.

## How manual payment works
The payment page displays:
- GTBank
- Account number: 1047214147
- Account name: TIJJANI ABDULHAQQ
- WhatsApp receipt number: 07048683390

A student transfers money and sends the receipt to WhatsApp. You manually verify it, open Admin Dashboard, select the student, generate a code for the correct plan, and send that code to the student. Code generation records the administrator's manual verification and the intended student. A code assigned to a student cannot be redeemed by another account. Each code is single-use and activates 7, 30 or 365 days from redemption. The app does not automatically verify bank transfers.

## Adding quiz questions
Log in as administrator. In **Add objective question**, enter the exact department/programme label students selected during registration. Add four options and choose the correct option. The question then becomes available to students in that department.

## Important notes / current MVP limitations
- FUGUS programmes in the registration selector are based on the university's published undergraduate programmes page. Medicine & Surgery is included as the owner's special free-access group; confirm the correct programme/department label with your classmates before launch.
- The session field is fixed to 2026/2027, but admission status is not automatically verified against the university. Admin should check student details manually.
- The department leaderboard totals quiz points. Daily quiz questions are drawn from the same department question bank; the admin must add enough questions for each department.
- The initial release records objective-test attempts. It does not yet provide a sophisticated anti-cheat system, timed exam proctoring, email password reset, or automatic bank reconciliation.
- Do not send passwords, API keys, or other secrets through Formspree or WhatsApp.
- Student personal data should be handled carefully. Publish a privacy notice and only collect information needed to operate the service.

## Official references
- FUGUS undergraduate programmes: https://www.fugusau.edu.ng/programmes/
- Supabase API security: https://supabase.com/docs/guides/api/securing-your-api
- Groq supported models: https://console.groq.com/docs/models
- Groq API reference: https://console.groq.com/docs/api-reference
