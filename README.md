# Memoiren

## PWA and color book

This is a build-free static site. Publish the repository root with GitHub Pages; the app uses relative paths that work at the project URL (`/STAR-MAP/`) and on a custom domain. The service worker uses network-first requests for pages and same-origin static assets. Bump `CACHE_NAME` in `sw.js` when changing the cache strategy or static asset set.

The color book is stored per Firebase user at `users/{uid}/settings/colorBook`. On first sign-in, existing local colors are copied to Firebase only if that user's cloud document does not exist. Confirm GitHub Pages is enabled for the repository, Firestore rules allow an authenticated user to read and write only their own color-book document, and the Pages domain is listed under Firebase Authentication's authorized domains.