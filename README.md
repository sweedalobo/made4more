# Made For More™ — Website Studio + Realtime Admin

A production-ready site for a web design studio, with a realtime admin dashboard for reviews and project enquiries. Built with plain HTML, CSS and JavaScript — no build step, no framework, and no npm dependencies (the included server uses only Node's standard library).

The design direction is **Swiss industrial print**: off-white paper, carbon ink, aviation red, hard grid lines, oversized type, mono metadata, crosshairs and a subtle mechanical grain.

---

## 1. What is included

```
portfolio/
├── index.html                 Main portfolio / sales page
├── admin.html                 Realtime admin dashboard (sign-in protected)
├── server.js                  Zero-dependency Node server + JSON API + SSE
├── package.json               npm start script
├── agreement.html             Full service agreement + hosting & domain terms
├── privacy.html               Privacy policy template
├── 404.html                   Styled error page
├── favicon.svg
├── robots.txt
├── sitemap.xml
├── README.md
├── data/                      Created at runtime (store.json + admin password)
├── assets/
│   ├── css/agency.css         Shared design system
│   ├── css/madeformore.css    Homepage styles
│   ├── css/admin.css          Dashboard styles
│   ├── js/madeformore.js      Homepage interactions + form submissions
│   ├── js/admin.js            Dashboard UI + realtime events
│   └── img/
│       ├── og-image.png
│       ├── demos/             Photography used inside the four demo sites
│       └── work/              Screenshot thumbnails used on the work cards
└── demos/
    ├── 01-marrow.html         Demo 01 — wood-fired restaurant
    ├── 02-aurel.html          Demo 02 — jewellery atelier
    ├── 03-fieldnote.html      Demo 03 — homeware e-commerce
    ├── 04-stillhouse.html     Demo 04 — bathhouse & wellness
    └── README.md              How to replace the demo pages
```

The main page contains:

- Sticky navigation + full-screen mobile menu with a contact footer
- Hero with an interactive 3D website showcase
- Four live project concepts with real screenshots
- Sticky mobile “Get a quote” CTA after the first screen
- Eight services with a selected-service detail panel
- Six-phase process
- About section with a text profile card
- Reviews section with live published reviews + review form
- Three-step contact/enquiry form with name, phone, service and budget
- Footer

Submissions from the review form and the enquiry form are stored on the server and pushed to the admin dashboard in real time.

---

## 2. Run it locally

```bash
npm start
```

Then visit:

- Site: `http://localhost:3000`
- Admin: `http://localhost:3000/admin`

On the first run the server creates `data/admin-password.txt` and prints the admin password in the terminal. Set `ADMIN_PASSWORD` to use your own:

```bash
# macOS / Linux
ADMIN_PASSWORD="your-strong-password" npm start

# Windows PowerShell
$env:ADMIN_PASSWORD="your-strong-password"; npm start
```

Opening `index.html` directly as a file still works for the visual site, but the forms cannot reach the API — they fall back to opening the visitor's email app.

---

## 3. Change the brand

The template uses the placeholder brand **HARDWIRE®**. Replace it everywhere:

1. `index.html`
   - `<title>`
   - meta description / Open Graph tags
   - `.brand__word`
   - footer brand
   - email addresses (`hello@hardwire.studio`)
2. `agreement.html`, `privacy.html`, `404.html`
   - brand name, email, footer
3. `favicon.svg`
   - replace the H/W mark with your own SVG
4. `assets/css/style.css`
   - colours live in `:root` at the top:
     ```css
     --paper: #f1efe9;
     --ink: #0b0b0b;
     --red: #e5231b;
     ```
   - fonts are loaded from Google Fonts in each HTML file:
     `Archivo`, `IBM Plex Mono`, `Instrument Serif`

If you use a different domain, update the canonical/Open Graph URL and `sitemap.xml`.

The social share image lives at `assets/img/og-image.png`. Replace it with a 1200×630 PNG or JPG that reflects your own brand, then update the `og:image` / `twitter:image` meta tags if you rename it.

---

## 4. Add your own demo websites

There are four work cards on the main page. Each one is an `<article class="work-card">` inside the `.work-grid` in `index.html`.

### Option A — Copy an existing card and swap the content

Replace:

- the index number (`[ 01 ]`)
- category (`Restaurant / Hospitality`)
- location / year (`Portland / 2026`)
- the preview link (`href="demos/01-marrow.html"`)
- the `aria-label`
- the screenshot (`src` and `alt` on `.work-card__img`)
- the domain in `.work-card__chrome em`
- the project title, description and tags

Example structure:

```html
<article class="work-card reveal">
  <div class="work-card__top">
    <span>[ 01 ]</span>
    <span>Your category</span>
    <span>City / 2026</span>
  </div>

  <a class="work-card__preview" href="demos/your-demo.html" aria-label="Open the Your Project website demo">
    <span class="work-card__chrome" aria-hidden="true">
      <i></i><i></i><i></i>
      <em>yourproject.com</em>
    </span>
    <img class="work-card__img" src="assets/img/work/your-project.webp" alt="Your Project website preview" width="1440" height="960" loading="lazy">
    <span class="work-card__open">Open demo ↗</span>
  </a>

  <div class="work-card__body">
    <h3 class="work-card__title">Your Project</h3>
    <p class="work-card__desc">One or two lines about the work and the problem it solved.</p>
    <div class="tags">
      <span>Web design</span><span>Development</span>
    </div>
  </div>
</article>
```

The preview works best with a 1440×960 screenshot, exported as a compressed WebP (quality 80 is a good balance). The card crops to a 16:10 frame below a small browser bar.

### Option B — Link to an external live demo

Change the card link:

```html
<a class="work-card__preview" href="https://your-demo-url.com" target="_blank" rel="noopener">
```

### The included demo pages

The four files in `demos/` are complete standalone concept pages with their own CSS:

| Demo | Direction | What it shows |
|---|---|---|
| Marrow | Dark, editorial, wood-fired restaurant | Menu tabs, image-led storytelling, reservation form |
| Aurel | Light, quiet jewellery atelier | Product photography, materials, private appointment form |
| Fieldnote | Bright homeware store | Category filters, quick-add bag, mobile checkout bar |
| Still House | Calm bathhouse and bodywork studio | Ritual pricing, membership, booking request form |

Each demo has a small top bar linking back to `../index.html#work`. Keep that link or remove it if the page becomes a real client site.

The photography in `assets/img/demos/` is downloaded from Unsplash and used as placeholder art direction. Replace it with licensed client photography before presenting a demo as real work. See `demos/README.md` for the full image list.

---

## 5. Contact + review forms

Both forms post JSON to the included server:

- `POST /api/enquiries` — project brief from the contact form
- `POST /api/reviews` — review from the reviews form

The server validates input, writes it to `data/store.json` and broadcasts it to the admin dashboard over Server-Sent Events.

If the API is unreachable (for example when the site is opened as a file or hosted on a purely static host), the forms fall back to opening the visitor's email client with a pre-filled message. Change `data-email` on both form tags and the email links in the footer/contact section to use a different address.

The review form does not publish automatically. New reviews appear as **Pending** in the dashboard; approve one to make it visible on the homepage.

## 6. Realtime admin dashboard

Open `/admin`. Features:

- Password sign-in with an HttpOnly session cookie (12-hour session)
- Overview with submission counts, average rating, pending reviews and new enquiries
- **Reviews**: approve/unpublish, delete, filter, search and CSV export
- **Messages**: read project briefs, reply by email, change status (New / In progress / Done), delete, filter, search and CSV export
- Live updates via Server-Sent Events — a new review or enquiry appears instantly with a toast notification
- Responsive layout down to phone width

### Password

The password comes from the `ADMIN_PASSWORD` environment variable. If it is not set, the server reads `data/admin-password.txt`; if that file does not exist, it generates a random password and prints it once in the terminal.

Always set `ADMIN_PASSWORD` in production and use HTTPS.

### Data

Submissions are stored in `data/store.json`. Back this file up. On hosts with an ephemeral filesystem (for example a free tier without a disk), the data is lost when the service restarts — attach a persistent disk/volume and mount it at `data/`, or use a paid plan with persistent storage.

The public `GET /api/reviews/public` endpoint only returns approved reviews. Enquiries are never exposed publicly.

### Security notes

- Passwords are compared in constant time; sessions are random 32-byte tokens kept in memory and expire after 12 hours.
- Public endpoints are rate limited per IP (6 submissions per 15 minutes; 10 login attempts per 15 minutes).
- Admin mutations require a same-origin request and a valid session cookie.
- User content is rendered with `textContent` in the dashboard and on the site, so submitted HTML is never executed.

---

## 7. Pricing, hosting and domain details

Project budget ranges in the enquiry form are set in `index.html` (the `#budget` select). The current ranges are ₹5,000–10,000, ₹10,000–15,000, ₹15,000–20,000, ₹20,000–25,000, ₹25,000–30,000 and ₹30,000+.

The site states, in three places, that **project budgets exclude domain registration and hosting**, which are billed separately at actual cost:

- the note under the services grid (`.service-note`)
- the note under the budget field (`.form-note--budget`)
- the note under the enquiry form controls

Update those notes and the hosting/domain rates in `agreement.html` (section 08) to match your real offer before publishing.

The agreement page covers:

- scope and deliverables
- timeline and client responsibilities
- fees and payment schedule
- revisions and change requests
- design and build standards
- content and licensing
- hosting, domains and third-party services
- ownership and handover
- support and maintenance
- confidentiality and portfolio rights
- cancellation and termination
- liability and governing law
- acceptance

**Important:** the agreement and privacy page are practical templates, not legal advice. Have a qualified lawyer review them for your jurisdiction and business structure before using them with clients.

---

## 8. Deploy

The site + dashboard need a host that runs **Node.js**. Static-only hosts can serve the site, but the forms will fall back to email and `/admin` will not work.

### Render

The repo includes a `render.yaml` blueprint, so Render can create the service, disk and environment variable prompt automatically.

**Blueprint (recommended):**

1. Push the folder to a Git repository.
2. In Render, choose **New → Blueprint** and connect the repo.
3. Render reads `render.yaml` and asks for `ADMIN_PASSWORD`. Enter a strong password and apply.
4. After the first deploy, open `https://<service-name>.onrender.com/admin`.

A persistent disk requires a paid instance type (Starter or higher). Free web services use an ephemeral filesystem, so submissions would disappear on every restart or deploy. Attaching a disk also disables zero-downtime deploys, so expect a brief restart when you deploy.

**Manual service setup:**

1. Create a **Web Service** and connect the repo.
2. Build command: `npm install` (there are no dependencies, so this is instant).
3. Start command: `npm start`.
4. Add environment variable `ADMIN_PASSWORD` = your strong password.
5. Add a **persistent disk** mounted at `/opt/render/project/src/data` (or your app's `data` folder) so submissions survive restarts.
6. Set the health check path to `/api/health`.
7. After the first deploy, open `https://your-app.onrender.com/admin`.

### Railway

1. New project → Deploy from repo.
2. Railway detects `package.json` and runs `npm start`.
3. Set `ADMIN_PASSWORD`.
4. Attach a volume mounted at `/app/data`.

### VPS (Ubuntu + Nginx)

```bash
# On the server
git clone <your-repo> /var/www/made-for-more
cd /var/www/made-for-more
ADMIN_PASSWORD="your-strong-password" node server.js
```

Keep it alive with `pm2` or a systemd service, and reverse-proxy port 3000 through Nginx with HTTPS (Let's Encrypt). Back up the `data/` folder.

### Static hosting (site only, no dashboard)

Netlify, Vercel or Cloudflare Pages can serve the site if you do **not** need the admin dashboard. In that case:

- the forms fall back to `mailto:` (visitor's email app)
- `/admin` and `/api/*` are unavailable

After deploying:

- Point your domain's DNS to the host.
- Enable HTTPS (required for secure `Secure` session cookies behind a proxy).
- Set `ADMIN_PASSWORD` and keep it private.
- Update `sitemap.xml`, `robots.txt` and the Open Graph URL in `index.html` with the real domain.
- Test the review form, the enquiry form and the live dashboard.
- Back up `data/store.json` regularly.

---

## 9. SEO & social

Already included:

- semantic HTML structure
- descriptive page title and meta description
- Open Graph tags
- `robots.txt`
- `sitemap.xml`
- accessible skip link, focus states and reduced-motion support
- responsive layout

Still to do before launch:

- replace the placeholder Open Graph copy/URL
- replace `assets/img/og-image.png` with your own social card
- add real client names, testimonials and project links
- remove or replace the demo pages if they are not your work
- set up Google Search Console / Bing Webmaster Tools
- add analytics and a cookie notice if your analytics require one

---

## 10. Accessibility notes

- All interactive controls are real links or buttons.
- The mobile menu updates `aria-expanded` and closes with `Escape`.
- The mobile menu is hidden from keyboard focus when closed.
- Accordions use native `<details>` / `<summary>`.
- `prefers-reduced-motion` disables the marquee, cursor and reveal animations.
- Focus-visible outlines are styled.
- Colour contrast is designed for the paper/ink palette; re-check if you change colours.

---

## 11. Notes on placeholder content

The following are sample content and should be replaced before you use this as a real business site:

- brand name and email address
- client names in the logo strip
- testimonials and names
- project titles, descriptions and demo pages
- prices, hosting rates and add-on fees
- social media links
- legal text and jurisdiction
- “Est. 2019”, “48+ sites”, “98 Lighthouse” and other stats
- availability dates

The layout, interactions and design system are ready. The content is yours to make real.
