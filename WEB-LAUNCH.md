# FinNexus 3.4 · Vercel launch

This release contains an Android app and a separate static web app. The web app is ready for a preview deployment. No live URL is created by downloading these files.

## Quick path from the Vercel ZIP

1. Extract the ZIP on a computer. Open a terminal in the folder containing vercel.json, verify-web.mjs and www.
2. With a current Node.js LTS installation, run the following commands one at a time.

```sh
node verify-web.mjs
npx vercel login
npx vercel
```

3. Choose your account, create a project and keep the current directory as the project root. The included configuration uses the Other preset, skips dependency installation, checks the prebuilt files and serves only www.
4. Open the returned HTTPS preview on mobile and desktop. Use sample data. Check first launch, Profile → Appearance, the scanner permission prompt, image upload and offline reload after the first page has finished loading. Test a blocked demo code without sending money.
5. When ready to publish, run this from the same linked directory.

```sh
npx vercel --prod
```

Use the production URL consistently. Each preview hostname, production hostname, browser profile and Android installation has separate records. Use Vercel deployment protection if access should be private. A public URL lets others load their own copy of the interface. Browser logout does not secure records against someone who can use your browser profile.

## GitHub alternative

Import Charan14057/FinNexus-App. Use the repository root, not the www subfolder. This release is on finnexus-v3. Verify the branch before deploying. If Vercel initially selects main, select the correct production branch in project settings and redeploy from finnexus-v3. Do not publish the older default branch by mistake.

The static bundle is committed to Git. After source edits run npm ci, npm run build, node verify-web.mjs and npm test with Chromium installed. Commit the updated www files with your changes. The standalone deployment ZIP needs no source dependencies. No API key, database, backend or signing key is required for web hosting.

## What to expect

- The clock uses the timezone of the device. Auto selects Dawn from 06:00, Day from 08:00, Dusk from 17:00 and Night from 19:00 until 06:00. Save a fixed scene in Profile to override Auto.
- Browser data stays in IndexedDB without app-level encryption. Android records stay in the encrypted app vault. There is no cross-device sync. Clearing site data removes local records.
- Use HTTPS for camera and offline features. Desktop can review and copy a UPI ID. Compatible Android browsers may offer an external UPI app picker. Provider authorization and bank status are outside FinNexus. The previously reported Google Pay safety warning is unresolved.
- After an update, close all tabs for the site and reopen it to activate the new offline cache. Opening index.html directly from disk is unsupported.

[CLI deployment](https://vercel.com/docs/projects/deploy-from-cli) · [Git deployment](https://vercel.com/docs/git) · [Configuration](https://vercel.com/docs/project-configuration/vercel-json)
