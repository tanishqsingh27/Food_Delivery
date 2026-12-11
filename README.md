# Food delivery apps

This repository contains the customer app (`foodies`), the admin panel
(`adminpanel`), and the Spring Boot API (`foodiesapi`).

## Live websites

- **Customer website:** [foodies-tanishq.vercel.app](https://foodies-tanishq.vercel.app/)
- **Admin panel:** [foodies-admin-tanishq.vercel.app](https://foodies-admin-tanishq.vercel.app/)

The admin panel requires an account with administrator access.

## Run locally

You need Node.js 22.12 or newer, JDK 21, and a running MongoDB instance. The
repository includes a Maven wrapper, so a separate Maven installation is optional.

Start the API in a PowerShell terminal at the repository root:

```powershell
# Explicitly use your local database (overrides any inherited MONGODB_URI).
$env:MONGO_URI = 'mongodb://localhost:27017/foodies'
.\start-api.ps1
```

The launcher finds JDK 21 and selects it for this process. This avoids the Java 11
installation on PATH causing compilation failures. To select another JDK 21
installation, use `-JavaHome 'C:\path\to\jdk-21'`.

Start the customer app in a second terminal:

```powershell
cd foodies
npm ci
npm run dev
```

Start the admin panel in a third terminal:

```powershell
cd adminpanel
npm ci
npm run dev
```

Open the customer app at <http://localhost:5173> and the admin panel at
<http://localhost:5174>. The API runs at <http://localhost:8080>. Keep all three
terminals running; use Ctrl+C to stop each process. If a port is already occupied
by a previous instance, stop that instance before restarting.

Both development servers proxy `/api` and `/uploads` to the API. For an API on a
different port, set `API_PROXY_TARGET` before starting Vite, for example:

```powershell
$env:API_PROXY_TARGET = 'http://localhost:8081'
npm run dev
```

## Configuration

- MongoDB: `MONGO_URI`, then `MONGODB_URI`, then
  `mongodb://localhost:27017/foodies` are used in that order.
- Food images: uploads are saved locally in `foodiesapi/uploads` when started
  with the launcher. Set `UPLOAD_DIR` to use another directory. Preserve this
  directory alongside the database. AWSConfig.java is unchanged and excluded
  from the application; AWS credentials are unnecessary for local uploads.
- Login tokens: `JWT_SECRET` can contain a Base64-encoded key of at least 32
  random bytes. Without it, the API generates a temporary key and users must
  sign in again after an API restart. Keep a stable secret for persistent logins.
- Payments: cash on delivery is available by default, without gateway credentials.
  Orders are saved as `Cash on delivery` (not paid), and the cart is cleared after
  saving the order. To enable online payments, set `RAZORPAY_KEY` and
  `RAZORPAY_SECRET_KEY` on the API and restart it. The checkout receives the public
  key from the API; no frontend payment key is needed. Use test credentials while
  developing. Unpaid online orders stay `Awaiting payment` until verified.
- Frontend API URL: `.env.example` files describe `VITE_API_BASE_URL`. For a
  production build, configure the host to proxy `/api` and `/uploads`, or supply
  the deployed API URL when building. Vite development proxies are not included
  in the static build.

The admin panel and management endpoints require an account whose `users.role`
is `ADMIN`. Registration always creates an ordinary user. Register your own
account, then promote that exact account in MongoDB; never grant admin access
based on a registration form field.

## Cloud deployment (same stack as CineNext)

Deploy `foodiesapi` on Render using its Dockerfile and `foodies` / `adminpanel`
as separate Vercel Vite projects. Use Node.js 22 or newer on Vercel.

Render variables: `MONGO_URI` (Atlas connection string with a dedicated Foodies
database), `JWT_SECRET` (stable Base64-encoded random key), `IMAGE_STORAGE=mongodb`,
and `CORS_ALLOWED_ORIGINS` (comma-separated exact customer/admin HTTPS origins).
The health endpoint is `/actuator/health`. The API uses Render's `PORT` variable.
The included `render.yaml` provides the service configuration.

Both Vercel projects need `VITE_API_BASE_URL=https://<your-api>.onrender.com/api`.
Their `vercel.json` files support direct navigation to React routes. Redeploy
after changing frontend environment variables. Free Render services can sleep;
API requests allow up to 90 seconds for startup.

Cloud image uploads use MongoDB GridFS (`fs.files` and `fs.chunks`) instead of
Render's temporary filesystem. Local runs continue using `uploads/` unless
`IMAGE_STORAGE=mongodb` is set. Existing local images and database records are
not automatically migrated to Atlas. COD requires no payment credentials.

## Verify changes

Run these commands in both frontend directories:

```powershell
npm run lint
npm run build
```

Run the backend tests from the repository root with JDK 21 selected:

```powershell
$env:JAVA_HOME = 'C:\path\to\jdk-21'
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
.\mvnw.cmd -f foodiesapi/pom.xml test
```

The automated backend tests use mocked repositories and do not need a running
MongoDB instance or payment credentials. Running the application itself requires
MongoDB.
