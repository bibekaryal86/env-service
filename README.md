# Env Service

A web app to manage the environment configurations of other apps, and the API those apps read them from.
It is a rewrite of the Spring Boot [env-service](https://github.com/bibekaryal86/env-service-legacy): the API that apps call is
kept as it was, and a frontend is added, so configurations no longer have to be changed in MongoDB Atlas.

- **[Overview](#overview)**
- **[Getting started](#getting-started)**
- **[Configuration](#configuration)**
- **[How it works](#how-it-works)**
- **[API](#api)**
- **[Moving from the old env-service](#moving-from-the-old-env-service)**
- **[Testing](#testing)**
- **[Deployment](#deployment)**

## Overview

This is an npm workspaces monorepo:

| Part | What it is | Local port |
|---|---|---|
| Frontend (`frontend/`) | React single page app | 7701 |
| API (`backend/`) | Express REST API, also forwards sign-in requests to the auth service | 7801 |
| Common (`common/`) | Zod schemas, DTO types and permission names used by both | |

```mermaid
flowchart LR
  Browser -->|"/api/v2 (bearer token)"| API
  Browser -->|"/auth/api"| API
  Apps["Other apps"] -->|"/api/v1 (basic auth)"| API
  API -->|"proxy, validate tokens"| Auth["Auth service (external)"]
  API --> DB[(MongoDB)]
```

**Main libraries**

- **Backend:** Express 5, MongoDB Node.js driver, Pino
- **Frontend:** React 19, MUI 9, TanStack Query, Zustand, React Router, Vite
- **Both:** TypeScript, Zod, Axios

**Pages**

| Path | Page |
|---|---|
| `/` | Sign in |
| `/home` | Pick an app from the dropdown to list, add, edit and delete its configurations. `/home?app=authsvc` opens that app |

**Where things are**

```text
backend/
├── src/
│   ├── api/configs/     Router, controller, service, repository and mapper of apps and configurations (/api/v2)
│   ├── api/legacy/      The read endpoint kept from the old env-service (/api/v1)
│   ├── database/        MongoDB connection
│   ├── middleware/      Authentication, auth proxy, logging, errors
│   └── config/          Environment variables
└── test/                Integration tests, with an in-memory repository in place of MongoDB
common/src/dto/          Schemas and types shared by backend and frontend
frontend/src/
├── pages/Home/          App picker, configuration table and dialogs
├── queries/             TanStack Query hooks
├── services/            API calls
└── stores/              Zustand stores: session, theme, alerts, configuration view
gcp/                     App Engine configuration
```

## Getting started

You need:

- Node.js 24 or later
- A MongoDB database, such as the one the old env-service uses
- Access to the auth service, with an app ID for env-service and an account to sign in with

**1. Install.** This also builds `common`, which the other two depend on.

```bash
npm install
```

**2. Configure.** Copy the examples and fill them in, see [Configuration](#configuration).

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**3. Start** the frontend and API, then open <http://localhost:7701>. API docs are at <http://localhost:7801/docs>.

```bash
npm run dev
```

After changing anything in `common/src`, run `npm run build:common`, or keep `npm run dev:common` running.

## Configuration

**Backend** (`backend/.env`)

| Variable | What it is |
|---|---|
| `ENV_PORT` | Port of the API when run locally, 7801 by default. On App Engine the `PORT` it sets is used instead |
| `AUTH_API_BASE_URL` | Base URL of the auth service |
| `VITE_ENVSVC_APPID` | The app ID of env-service in the auth service, the same as in the frontend |
| `AUTH_CACHE_TTL_MS` | How long a validated token is trusted before it is checked again, 30000 by default |
| `ENVSVC_BASIC_USER`, `ENVSVC_BASIC_PWD` | Basic auth of `/api/v1`. The apps send these as `ENVSVC_USR` and `ENVSVC_PWD`. They were `AUTH_USR` and `AUTH_PWD` in the old env-service |
| `CORS_ORIGINS`, `CORS_HEADERS`, `CORS_METHODS` | Comma separated |
| `LOG_LEVEL`, `LOG_DIR`, `LOG_BODY` | Logging. Bodies, which hold configuration values, are only logged with `LOG_BODY=true` in sandbox |
| `MONGO_URI` | MongoDB connection string, such as `mongodb+srv://user:password@cluster.example.mongodb.net` |
| `MONGO_DB` | Database name, `MONGO_DB` of the old env-service |
| `SECRET_KEY`, `SECRET_LENGTH`, `SECRET_ALGO1` | Encryption of encrypted configurations: the key, its length in bytes (16, 24 or 32) and `AES`. The same variables, with the same values, as the apps that decrypt them |

**Frontend** (`frontend/.env`)

| Variable | What it is |
|---|---|
| `VITE_ENVSVC_APPID` | The app ID of env-service in the auth service |

**Permissions.** The auth service gives each user permissions for env-service. A super user has all of them.

| Permission | Allows |
|---|---|
| `ENVSVC_CONFIG_READ` | Seeing apps and their configurations |
| `ENVSVC_CONFIG_CREATE` | Adding configurations, and with them new apps |
| `ENVSVC_CONFIG_UPDATE` | Editing configurations |
| `ENVSVC_CONFIG_DELETE` | Deleting configurations |
| `ENVSVC_CONFIG_DECRYPT` | Seeing encrypted values decrypted, with `ENVSVC_CONFIG_READ`. Saving a value encrypted needs only create or update |

## How it works

As in the old env-service, each app has its own MongoDB collection, named `app_<appName>`, and each configuration is
one document in it:

```json
{
  "name": "baseUrlForLinkInEmail",
  "stringValue": null,
  "listValue": null,
  "mapValue": { "sandbox": "http://localhost:8000" },
  "isEncrypted": false
}
```

- A configuration has a name, unique within its app, and one of a text (`stringValue`), a list of texts
  (`listValue`) or a map of texts (`mapValue`). Empty values are stored as `null`.
- `isEncrypted` says whether the values are encrypted. Values are always sent plain; when
  `isEncrypted` is true the service encrypts them before saving: the text, each list item and each map value, not map
  keys. It is AES, done as the Java apps do it (`Cipher.getInstance("AES")`, the key from `SECRET_KEY` cut or padded to
  `SECRET_LENGTH` bytes, Base64), so the apps decrypt what they read from `/api/v1` as before. Left out of a create or
  update, it is `false`, and documents saved before it existed are read as `false`.
- `GET /api/v2/apps/{appName}/configs` returns encrypted values as stored; with `?decrypted=true` it returns them
  decrypted. The frontend asks for that when **Decrypt encrypted values** is turned on, and when an encrypted
  configuration is edited, so that the form holds the plain values and saving encrypts them again. Decrypting needs
  `ENVSVC_CONFIG_DECRYPT` as well as `ENVSVC_CONFIG_READ`. Without it, editing an encrypted configuration starts with
  its values blank, to be entered again; map keys are not encrypted, so they stay.
- An app exists while it has configurations. A new app is saved with its first configuration, and deleting its last
  configuration drops its collection.
- App names may contain letters, numbers, hyphens and underscores. Map keys may not contain dots or start with `$`.
- Configurations can now be updated, from the frontend. An update replaces the whole configuration, name included.
- Values are hidden in the frontend until **Show values** is turned on, since they are often secrets.

## API

**`/api/v2`, for the frontend.** Needs a bearer token from the auth service, and the permission named above.
Responses use the `{ data, metadata }` envelope of the other services.

| Method and path | What it does |
|---|---|
| `GET /api/v2/apps` | Apps, with how many configurations each has |
| `GET /api/v2/apps/{appName}/configs` | Configurations of the app, sorted by name. `?decrypted=true` decrypts encrypted values |
| `POST /api/v2/apps/{appName}/configs` | Adds a configuration. 409 if the name is taken |
| `PUT /api/v2/apps/{appName}/configs/{id}` | Replaces a configuration. 404 if it is not there, 409 if the name is taken |
| `DELETE /api/v2/apps/{appName}/configs/{id}` | Deletes a configuration |

**`/api/v1`, kept from the old env-service for the apps that read their configuration.** Needs basic auth.
Only reading is served here; everything else is in `/api/v2`. The other routes of the old service answer
**410 Gone** (below), and any other `/api/v1` request is answered 404.

| Method and path | What it does |
|---|---|
| `GET /api/v1/{appName}` | Configurations of the app, as `{ envDetails: [...], errMsg: null }`, and errors as `{ envDetails: null, errMsg }`, as before |
| `GET /api/v1/tests/ping` | Health check, no authentication. Kept at this path because gateway-service pings it |

The removed routes still need basic auth, change nothing, and answer 410 as `{ envDetails: null, errMsg }`, where
`errMsg` names the `/api/v2` route to call instead. Where one v2 route replaces it exactly, a
`Link: <...>; rel="successor-version"` header gives its URL. A redirect would not help: `/api/v2` needs a bearer
token, not basic auth, and answers in another shape.

| Removed route | Call instead | `Link` header |
|---|---|---|
| `GET /api/v1/appNames` | `GET /api/v2/apps` | yes |
| `POST /api/v1/{appName}` | `POST /api/v2/apps/{appName}/configs` | yes |
| `PUT /api/v1/{appName}/{id}` | `PUT /api/v2/apps/{appName}/configs/{id}` | yes |
| `DELETE /api/v1/{appName}/{name}` | `DELETE /api/v2/apps/{appName}/configs/{id}`: by id, from `GET /api/v2/apps/{appName}/configs` | no |
| `DELETE /api/v1/appNames` | Nothing: an app is dropped when its last configuration is deleted | no |

Because `GET /api/v1/appNames` is taken, v1 cannot read an app named `appNames` (in any case).

The full schema is in the OpenAPI document, served in sandbox at `/docs` and `/openapi.json`.

## Moving from the old env-service

The apps need no code change. `shared-service` (`AppEnvProperty`), `dependency-service` and the others call
`GET {ENVSVC_BASE_URL}/api/v1/{appName}` with basic auth, and get the same response.

1. Use the same MongoDB database: `MONGO_URI` from `MONGO_USR`, `MONGO_PWD` and `MONGO_APP` of the old service, and
   the same `MONGO_DB`. Documents saved by the old service are read as they are; its `_class` field is ignored.
2. Set `ENVSVC_BASIC_USER` and `ENVSVC_BASIC_PWD` to the old `AUTH_USR` and `AUTH_PWD`, so that the apps' credentials
   keep working.
3. Add env-service as an app in the auth service, set its ID as `VITE_ENVSVC_APPID`, and give users the
   [permissions](#configuration).
4. If the new service gets a new URL, change `ENVSVC_BASE_URL` in the apps.

Differences from the old service:

- `/api/v1` only reads. Creating, updating and deleting, and listing apps, moved to `/api/v2`, which needs a
  signed in user. `POST /api/v1/{appName}`, `PUT /api/v1/{appName}/{id}`, `DELETE /api/v1/{appName}/{name}` and
  `GET` and `DELETE /api/v1/appNames` are gone: anything that still calls them gets a 410 naming the `/api/v2` route
  to call instead.
- An app's collection is dropped as soon as its last configuration is deleted, so there is no nightly cleanup.
- `id` is returned as a string, where the old service returned MongoDB's object.
- Documents have an `isEncrypted` field, which `/api/v1` leaves out of its response.
- Values that were saved already encrypted, through the old service, have no `isEncrypted` and are shown as stored.
  To mark one as encrypted, edit it, enter its plain value and tick **Encrypted**: entering the encrypted text with
  the box ticked would encrypt it twice.
- A unique index on `name` is created in each app's collection when a configuration is first saved there. If old data
  already has two configurations with the same name, the index is skipped and logged, and the check in the service
  still applies.

## Testing

```bash
npm test
```

- **Backend:** integration tests through HTTP with supertest. The auth service is stubbed with nock, and MongoDB is
  replaced with an in-memory repository, so no database is needed. `MongoConfigsRepository` itself is not covered.
- **Frontend:** page tests of the real app with Testing Library, against a fake API in MSW.

Also: `npm run lint`, `npm run prettier` and `npm run type-check`.

## Deployment

App Engine, as the other services: the frontend is the `default` service, the API the `api` service, and
`gcp/dispatch.yaml` routes `/api` and `/auth/api` to the API.

```bash
npm run gcp:prepare
```

This builds everything and copies what each service needs into `gcp/frontend` and `gcp/backend`, including
`backend/.env`. Then deploy from `gcp/`:

```bash
gcloud app deploy backend/app.yaml frontend/app.yaml dispatch.yaml
```
