# Hanish Lead Generation (Google Cloud version)

Everything runs in the cloud on Vercel. No laptop scraping.

## 1. Google Cloud key (about 5 minutes)
1. Go to console.cloud.google.com, create a project, and turn on billing (new accounts get free credit).
2. APIs & Services > Library > enable **Places API (New)**.
3. APIs & Services > Credentials > Create credentials > API key. Under "API restrictions" choose Places API (New) only.
4. Billing > Budgets & alerts: set a monthly budget with an alert so a bug can never surprise you.

## 2. Gmail App Password
Google Account > Security > turn on 2-Step Verification > App passwords > create one. You get 16 characters.

## 3. Deploy on Vercel
Push this folder to GitHub, import it in Vercel, and add 4 environment variables:
`GOOGLE_PLACES_API_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `APP_PASSWORD` (any password you choose; Hanish types it into the app).

## How it works
City > map box > split into a grid of areas > each area is searched for the business type (up to 60 places) > keep only places with a phone, no website, rating and review minimums > stop once there are enough > split between emails (each person gets their own leads) > email a CSV with subject "3rd December 2026 Leads" (tomorrow, India time).

## Cost
Searches that return phone, website and rating are billed by Google at about $35 per 1,000 requests (first ~1,000 a month free). Each request returns up to 20 places and only some qualify, so 800 leads a day can be a few hundred requests. The app shows a running cost estimate. Use the budget alert in step 1.
