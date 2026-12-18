# RoleBoard

A small React/JSX, Node/Express and MongoDB job-posting shortlist. Save a URL, search/filter your shortlist, record status changes and review history. Included employers and postings are fictional. This is a local portfolio app; it does not scrape job sites, verify vacancies, submit applications or contact employers.

## Run

Requires Node 24, npm and MongoDB 8+ running locally. Start a dedicated MongoDB instance with a dedicated empty data directory (create `data/mongo` first):

```sh
mongod --dbpath data/mongo --port 27029 --bind_ip 127.0.0.1
```

In another terminal, from this project directory:

```sh
npm ci
npm test
npm run build
npm run seed
npm start
```

Open http://127.0.0.1:8092/. Stop with Ctrl+C. `MONGO_URL` overrides the default mongodb://127.0.0.1:27029; database name is `roleboard_demo`. Use a dedicated local server, not a production database. The API binds to loopback; database files remain under the chosen dbpath. MongoDB 9.0.2 was used locally; CI uses MongoDB 8.0. The seed inserts three example.com postings without resetting existing progress. No .env file is loaded automatically. No Docker installation is required locally.

## Demo

Create Aster Demo / Junior Full Stack Developer / https://example.com/jobs/aster. Mark applied, then interview, then closed. Reopen moves closed back to saved. History shows each change with its timestamp. Filter by status or submit a company/title search. Six items appear per page. Reopen the app and refresh to read stored progress. The list and history view are snapshots; this is not a realtime subscription.

## API and consistency

- GET `/api/roles?q=literal&status=saved&page=1`: items, hasNext and page. Status is optional; search is literal case-insensitive company/title text, at most 80 characters. Page 1–99999. Unknown query fields are rejected.
- POST `/api/roles`: company (2–80), title (2–120), url (max 1000 input characters). Names are trimmed and reject control characters. A new role starts saved/version 1. Returns 201, or 409 for a duplicate normalized URL.
- PATCH `/api/roles/:id`: integer version and target status. Returns the updated document or 409 when stale/invalid. Unknown JSON fields are rejected, body limit 16 KB.

Allowed transitions: saved→applied/closed, applied→interview/closed, interview→closed, closed→saved. A MongoDB single-document conditional update matches `_id` and `version`, then changes status, increments version and appends history atomically. Eight simultaneous edits with the same version produce one winner. No replica-set transaction is needed for this single-document invariant. History is limited to 100 changes, checked before the version-guarded write.

HTTPS URLs without embedded credentials are required. Hash fragments, utm_* tracking parameters and isSelfProfile are removed; remaining query parameters are sorted. A unique URL index prevents concurrent duplicate saves. Paths, trailing slashes and other parameters remain significant; different URLs for one posting can still be saved. POST is not an idempotent replay endpoint: after a lost success response, an exact retry reports duplicate rather than returning the original result. Stored URLs are never fetched by the server. Opening a posting is an explicit user action in a separate tab with noopener/noreferrer.

## Limits

No login, authorization, edit/delete, attachments, private notes, expiry detection, automated application or AWS deployment. Use synthetic data only. Unauthenticated local APIs are not suitable for public hosting. Search is not full-text indexed; offset pagination is suitable for a small shortlist and can shift under concurrent inserts. No performance or mobile-device validation claims. A visible history snapshot can be outdated until reopened/refreshed. User learning/mastery and project delivery are separate.

## Verification

`npm test` runs 10 real HTTP/MongoDB tests in a uniquely named temporary database, dropped afterward. Tests cover creation/persistence, normalized duplicate URLs, unsafe URLs, invalid fields, lifecycle history, stale/invalid edits, eight concurrent edits, literal search/filter/paging, invalid queries/resources and the history bound. `npm run build` produces the React bundle. `npm ci` uses the committed lockfile. CI runs install, database tests and build.

## Project scope

This is an AI-assisted portfolio project for local use with sample data.
