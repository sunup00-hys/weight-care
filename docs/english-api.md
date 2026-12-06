# English storage API v1

Existing project: mwwzfrslmqhcgywnhrir. Existing Supabase Auth session and per-owner RLS are reused. No service key, custom static-page secret or third-party GPT API key is required.

## Model

`child_english_records` stores seven tagged aggregate types: profile, lesson (sentence assessments and corrections as owned JSON children), assessment, curriculum (one row per week/topic), item (expression/grammar and attempts), level, report. Schema validation is kind-specific and runs in the DB trigger using pg_jsonschema. This avoids orphaned sentence rows and makes lesson edits atomic. `child_english_history` keeps before-images of updates/deletes. It has select-owner and trigger-only insert policies; browser callers cannot update/delete history. Existing child_growth_records, child_daily_tasks, child_praise_ledger are untouched.

Primary key: `(user_id, child, kind, id)`; `date`, `data`, `version`, `created_at`, `updated_at` are stored. All API writes use the authenticated user; ownership cannot be edited. `english-output.schema.json` describes the import envelope and payloads. No total score/independent rate is stored as a trusted client assertion; metrics are derived from validated evidence.

## Query

Using the existing signed-in supabase-js client:
```js
const {data,error}=await db.from('child_english_records')
 .select('*').eq('user_id',session.user.id).eq('child','seojun')
 .order('date').order('id').order('kind').order('child').range(0,999);
if(error) throw error;
```
Paginate until the returned page is shorter than 1000. RLS independently enforces owner access even if the client omits filters. The UI filters the selected child and exports a new context snapshot before each lesson. Do not expose the session token in a project prompt.

## Atomic save

```js
const {data,error}=await db.rpc('save_child_english',{p_records:bundle.records});
if(error) throw error;
// data: {saved: integer, duplicates: integer}
```
POST `/rest/v1/rpc/save_child_english`, JSON body `{"p_records":[...]}`, `apikey` public key plus `Authorization: Bearer <existing user access token>`. This is an authenticated API contract for a future authorized client, not a public anonymous endpoint. No connector/Actions integration is deployed by this change.

1–100 records in one SQL transaction. Full server-side type/range/required/unknown-property validation. Duplicate `(child,kind,id)` within a batch is rejected. A per-owner advisory transaction lock serializes imports. Existing identical id/date/data is skipped; different content is rejected. Updates must add `expected_version` with the loaded version; stale versions are rejected. The browser strips this field for offline import backups, keeping imports non-destructive.

Level records require an earlier/equal-date complete assessment belonging to the same child. Assessment rows are inserted before levels in a batch. Item mastery requires correct, unhinted, novel, non-repeated application after first_date. Future lesson/assessment dates and invalid sentence exclusions are rejected. Import `is_example:true` is rejected. No real study rows are seeded.

## Delete

Delete with owner+child+kind+id+loaded-version filters and `.select('id')`; require exactly one returned row. The before-image is retained by the audit trigger. A database administrator can restore using audit evidence; there is no parent restore UI in this version. Deleting a lesson does not automatically delete separately maintained expression/curriculum evidence: review those records separately if the original entry was incorrect.

## Security and limits

RLS uses auth.uid() ownership, not user_metadata. anon has no table/RPC access. SQL functions use SECURITY INVOKER and an empty search_path; direct table writes still invoke the validation trigger. A signed-in user can read only their own rows and history. Existing publishable key is intentionally public; it is not a service role key.

This static site runs no speech/LLM API. All teacher outputs are generated in the user's ChatGPT project then parent-confirmed on the site. Project custom instructions do not grant network or database access. Future connectors must authenticate each user and preserve this owner model.

## Development checks

`node tests/english.test.mjs`
`node tests/child-activity.test.mjs`
`python3 scripts/build-english-schema.py` regenerates the JSON contract (temporary record-schema file is only used by migration authoring; do not deploy it).
`node scripts/build-english-db-test.mjs` creates rollback-only SQL in /tmp for an authorized DB administrator; it changes JWT role context only within a transaction. This script was prepared but execution was declined in this session, so successful live CRUD isolation testing must not be claimed.
