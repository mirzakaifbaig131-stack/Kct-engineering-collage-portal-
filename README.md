# K.C.T. Engineering College Portal

Official-style responsive web portal and content administration dashboard for **K.C.T. Engineering College, Kalaburagi, Karnataka, India**.

## Features

- **Institutional Design**: Academic Deep Navy & Restrained Gold visual hierarchy with custom SVG collegiate emblem and architectural backdrops.
- **16 Routes & Pages**:
  - Home (`/`), About (`/about`), Academic Departments (`/departments`) & Department Detail (`/departments/:slug`)
  - Admissions (`/admissions`), Academics & VTU Scheme (`/academics`), Campus Facilities (`/facilities`)
  - Training & Placement Cell (`/placements`), News & Events (`/news`), Searchable Notices & Circulars Archive (`/notices`)
  - Mandatory Disclosures & Anti-Ragging Policy (`/disclosures`), Campus Gallery (`/gallery`), Contact & Location (`/contact`), Privacy Policy (`/privacy`)
  - Admin Login (`/admin/login`) and Administrative Dashboard (`/admin`)
- **Zero Mandatory Configuration**: Runs out of the box using **Temporary Local Storage** for development and preview on Vercel without requiring Firebase environment variables.
- **Admin Management Suite**: Create, edit, publish, draft, pin, and delete notices; manage departments, events, news, gallery, and site contact info.
- **Vercel Ready**: Includes `vercel.json` SPA rewrite rules so all deep routes refresh seamlessly.

## Quick Start

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Build for production
npm run build
```

## Deployment to Vercel

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full instructions. Zero environment variables are required for deployment.
