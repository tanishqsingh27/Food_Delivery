# Foodies admin panel

Install dependencies with `npm ci`, start the backend, then run `npm run dev`.
The panel opens at http://localhost:5174. The customer app uses port 5173.

The Vite development and preview servers forward `/api` and `/uploads` to
http://localhost:8080. Copy `.env.example` to `.env.local` to override
`API_PROXY_TARGET`. For a separately hosted production API, set
`VITE_API_BASE_URL` before building and allow the panel origin in the API CORS
configuration. With the default `/api` base, your production web server must
forward `/api` and `/uploads` to the API.

Run `npm run lint` and `npm run build` to check the application.
`npm run preview` serves the production build at http://localhost:4174.

The panel manages the food catalog and order status. Its API endpoints currently
have no admin authentication; keep this local setup private until admin access
control is configured.
