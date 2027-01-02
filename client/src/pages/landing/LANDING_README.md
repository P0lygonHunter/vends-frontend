# Marketing Landing Page (Synapse EduCore)

**Location:** `client/src/pages/landing/LandingPage.jsx`  
**Route:** `/` (public marketing home)  
**School login:** `/login`  

## What this is
Public marketing page for principals / cold outreach. Not the school dashboard.

## CEO editable content
Fields live in MongoDB `SiteContent` (same document as legal pages).

CEO panel → **Site & Legal** → section **Marketing landing page**.

API:
- Public: `GET /api/site-content` → `content.landing`
- CEO: `GET/PATCH /api/ceo/site-content` → landing* fields

## Files
| File | Role |
|------|------|
| `LandingPage.jsx` | Full page UI |
| `LANDING_README.md` | This map for humans / other AIs |

## Do not
- Put school-auth logic here
- Hide this under random utils folders
