# Time Tracker dashboard

Temporary Phase 1 connectivity screen built with React, Vite, TypeScript and Tailwind CSS v4. It makes a real `GET /health` request and accepts `{ "status": "ok" }`.

Node.js 22.14.0 and npm 10.9.2. Copy `.env.example` to `.env` and set `VITE_API_URL` to the API origin. The default is `http://localhost:3000`. Ensure the backend allows the dashboard origin through CORS.

```sh
npm install
npm run dev
npm run typecheck
npm run build
```

No cloud services or product workflows are configured in this phase.
