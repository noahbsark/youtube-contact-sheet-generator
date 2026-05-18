# YouTube Contact Sheet Generator

A static, GitHub Pages-ready web app for creating a high-resolution contact sheet from a local video file. Paste a YouTube URL for reference, upload the local video, and generate timestamped frames sampled throughout the video.

The finished contact sheet is useful when you want to show an AI model the visual flow of a YouTube video and ask for title, description, tag, and thumbnail ideas.

## Why YouTube links are reference-only

GitHub Pages is static hosting. A browser-based app cannot reliably capture frames directly from YouTube videos because of cross-origin restrictions, embedded player limitations, and browser security rules.

For that reason, the YouTube URL is only used to:

- Extract and display the YouTube video ID
- Show a YouTube thumbnail preview when available
- Add the URL to the copyable AI prompt
- Include the video ID in the downloaded filename

## Why local upload is required

The actual frame extraction happens from an HTML5 `<video>` element using a file you choose from your device. The app seeks through the local video and draws frames to a canvas.

## Privacy note

Your video never leaves your browser. There is no backend, no API key, no upload, no tracking service, and no build step. Processing is done locally with browser APIs.

## Features

- Supports common YouTube URL formats:
  - `youtube.com/watch?v=`
  - `youtu.be/`
  - `youtube.com/shorts/`
  - `youtube.com/embed/`
- Upload a local video file with the File API
- Capture frames by percentage, defaulting to every 5%
- Captures 0%, 5%, 10%, 15%, and so on through 100%
- Labels each frame with percentage, timestamp, and frame number
- Creates a high-resolution contact sheet on a canvas
- Lets you choose frame width, columns, interval percentage, PNG/JPEG output, and JPEG quality
- Shows progress and useful errors while generating
- Provides a preview and download link
- Includes a copyable AI prompt

## Deploy to GitHub Pages

1. Create a GitHub repository.
2. Extract this ZIP file.
3. Upload all extracted files to the repository root:
   - `index.html`
   - `style.css`
   - `script.js`
   - `README.md`
   - `.nojekyll`
4. Go to **Settings → Pages** in the GitHub repository.
5. Under **Build and deployment**, choose **Deploy from a branch**.
6. Choose the **main** branch and the **/ root** folder.
7. Click **Save**.
8. Open the GitHub Pages URL after deployment finishes.

## How to use

1. Paste the YouTube video URL. This is optional but recommended for reference.
2. Upload the matching local video file from your device.
3. Adjust settings if needed:
   - Frame width: default 640 px
   - Columns: default 4
   - Interval percentage: default 5%
   - Output format: PNG or JPEG
   - JPEG quality: used only for JPEG output
4. Click **Generate contact sheet**.
5. Wait for the progress bar to finish.
6. Preview the generated contact sheet.
7. Click **Download contact sheet**.
8. Copy the AI prompt and provide it to an AI model along with the downloaded image.

## Browser compatibility notes

This app uses standard browser APIs:

- File API
- `URL.createObjectURL()`
- HTML5 video
- Canvas 2D
- `canvas.toBlob()`
- Clipboard API for the copy button

Modern Chrome, Edge, Firefox, and Safari should work with browser-supported video formats. If a file cannot be decoded, convert it to a widely supported H.264 MP4 and try again.

Large videos, high frame widths, or very frequent sampling can create large images and use significant memory. If generation fails, reduce the frame width or increase the interval percentage.
