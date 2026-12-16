# Deployment Guide: K.C.T. Engineering College Portal

This project is prepared for immediate deployment to **GitHub** and **Vercel** with zero required environment variables. It operates out of the box using **Temporary Local Storage** for preview and development, with optional Firebase support if cloud persistence is desired later.

---

## 1. Deploying to GitHub

Follow these steps from your local terminal in the project directory:

```bash
# 1. Initialize git repository (if not already initialized)
git init

# 2. Add all files to staging
git add .

# 3. Create initial commit
git commit -m "feat: K.C.T. Engineering College official portal ready for Vercel deployment"

# 4. Set the main branch
git branch -M main

# 5. Link to your GitHub repository (replace with your repo URL)
git remote add origin https://github.com/YOUR_USERNAME/kct-engineering-college.git

# 6. Push to GitHub
git push -u origin main
```

---

## 2. Deploying to Vercel

### Step A: Import your GitHub Repository
1. Log in to [Vercel](https://vercel.com).
2. Click **"Add New..."** → **"Project"**.
3. Select your GitHub account and click **"Import"** next to `kct-engineering-college`.

### Step B: Build Settings Verification
Vercel will automatically detect the project configuration:
- **Framework Preset**: `Vite`
- **Root Directory**: `./` (default)
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Install Command**: `npm install`

### Step C: Environment Variables (Recommended for Production)
- To enable permanent Admin Portal login on Vercel across all serverless instances, add these Environment Variables in **Vercel → Project Settings → Environment Variables**:
  - `ADMIN_PASSWORD` = your chosen administrator password
  - `ADMIN_SESSION_SECRET` = a random string (at least 16 characters) for persistent session token verification across serverless instances
- If `ADMIN_PASSWORD` is omitted initially, `/admin/login` presents a one-time setup form on first visit.
- If you connect Firebase in production, also add:
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`

### Step D: Click Deploy
1. Click the **"Deploy"** button.
2. In ~45–60 seconds, your site will be live on a `*.vercel.app` domain.
3. The included `vercel.json` and `api/index.mjs` route `/api/*` requests to the server authentication & gallery API while keeping deep frontend SPA routes (`/departments/...`, `/notices`, `/attendance`, `/admin`) working on reload.

---

## 3. Admin Access

- **Admin Login Route**: `/admin/login`
- Sign in using your server-configured administrator password (`ADMIN_PASSWORD`).
- In the dashboard, you can view storage status and restore initial verified college records at any time.
