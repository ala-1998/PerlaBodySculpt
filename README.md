<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/75547ac4-1835-4053-b6c9-18fc243eeaa1

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Fiche médicale préopératoire

The French preoperative questionnaire is available at `/fiche-medicale`. It creates a signed PDF in the browser; without delivery configuration, the PDF is downloaded locally and is not transmitted.

The Vercel function at `/api/send-pdf` sends the completed PDF as an email attachment through Resend. If delivery is not configured or fails, the page downloads the PDF locally as a fallback.

Configure these server-only variables under Vercel **Project Settings → Environment Variables**:

```env
RESEND_API_KEY=re_xxxxxxxxx
MEDICAL_FORM_TO=clinic@example.com
MEDICAL_FORM_FROM=Perla Body Sculpt <forms@your-verified-domain.com>
```

1. Create a Resend account and verify the sender domain used by `MEDICAL_FORM_FROM`.
2. Create a Resend API key and add it as `RESEND_API_KEY` in Vercel.
3. Add the clinic inbox as `MEDICAL_FORM_TO` and the verified sender as `MEDICAL_FORM_FROM`.
4. Select the Vercel environments where these variables should apply (Production, Preview, or Development).
5. Redeploy the site; keep all three values server-side and use an email provider approved for sensitive health information.
