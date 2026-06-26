# the love of my life — site

Simple static site to share photos, videos and romantic messages.

How to use
- Add your photos to `assets/photos/` and update `assets/photos/photos.json` with filenames (e.g. `photo1.jpg`).
- Add videos to `assets/videos/` and update `assets/videos/videos.json`.
- Add love notes to `assets/messages/messages.json`.
 - Add love notes to `assets/messages/messages.json`.

Manage uploads from the browser
- Open the site and use the "Manage Gallery" section to add photos or videos directly from your browser. Uploaded files are stored in your browser's IndexedDB (local to this device).
- Use the "Export Uploaded Files" button to download a zip containing your uploaded files and updated manifests. Extract the zip into the project folder to include the files in the repository.


-Background video
- If you want a video background, add a muted MP4 named `bg.mp4` to `assets/bg/` (or change the filename in `index.html`). The site will try to autoplay the muted video; if the browser blocks autoplay, use the "Toggle Background" button in the hero to start it.
- Keep the file small and encoded with H.264 for wide compatibility. Consider adding a poster image or a fallback background image for mobile.
 - Important: do not upload copyrighted music you don't own or have rights to distribute.

Local preview

Open `index.html` in a browser (or use a tiny static server). Example using Python 3 in the project folder:

```powershell
python -m http.server 8000
# then open http://localhost:8000
```

Deploy to GitHub Pages
1. Create a new GitHub repo and push this folder.
2. In repo Settings → Pages, select the `main` branch (or `gh-pages`) and the root folder. Save.
3. Your site will be available at `https://<username>.github.io/<repo>` shortly.
