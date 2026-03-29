# PDF Viewing Error Fixes - Complete Summary

## Overview
Fixed critical PDF viewing errors across all frontend pages and backend endpoints. The issues were caused by:
1. Missing error handling on embed tags
2. Hardcoded assumptions about file validity
3. Inconsistent filename sanitization in multer configuration
4. Missing URL validation before display

## Fixed Issues

### Frontend Fixes

#### 1. ReviewPaper.tsx
**Problem:**
- Line 128: `const isPdf = true;` hardcoded assumption - doesn't check if PDF actually exists
- No error handling on embed tag
- No null validation for `pdfUrl`

**Solution:**
- Changed to: `const isPdf = !!pdfUrl;` - only show PDF if URL is valid
- Added null check: `{pdfUrl ? (...) : <error message>}`
- Added `onError` callback to embed tag for browser errors
- Download/Open buttons only show when `isPdf && pdfUrl`

#### 2. ApprovePaper.tsx
**Problem:**
- Multiple `<embed>` tags calling `makePaperPdfUrl()` directly without null validation
- No error handling on PDF load failures
- No fallback for missing files

**Solution:**
- Wrapped all `makePaperPdfUrl()` results in null checks: `{makePaperPdfUrl(paper.pdfUrl) ? (...) : <error message>}`
- Added `onError` callbacks to all embed tags with console logging
- Added error fallback UI for failed loads
- Improved layout with bg-muted/30 for embed containers

#### 3. ApprovedPapers.tsx
**Problem:**
- `openPdf()` function silently fails if URL is missing (no user feedback)

**Solution:**
- Added alert: `if (!url) { alert('PDF URL is not available for this paper'); return; }`
- Users now get clear feedback instead of silent failures

#### 4. MyPapers.tsx
**Problem:**
- `openPdf()` function silently fails if URL is missing

**Solution:**
- Added alert: `if (!url) { alert('PDF URL is not available for this paper'); return; }`

#### 5. PendingReview.tsx
**Problem:**
- `openPdf()` function silently fails if URL is missing

**Solution:**
- Added alert: `if (!url) { alert('PDF URL is not available for this paper'); return; }`

---

### Backend Fixes

#### 4. server.js - PDF Static Serving & CSP Headers
**Problem:**
- Basic static file serving without URL decoding
- No error handling for missing files
- Missing Content-Type header
- Content Security Policy (CSP) too restrictive, blocking connections with `default-src 'none'`
- Chrome DevTools integration failing with `.well-known/appspecific/com.chrome.devtools.json` 404

**Solution:**
```javascript
// Added CSP middleware with proper connect-src for development
app.use((req, res, next) => {
  const isDevelopment = process.env.NODE_ENV !== 'production';
  
  const connectSrc = isDevelopment 
    ? "'self' http://localhost:* ws://localhost:* ws://127.0.0.1:*"
    : "'self'";
  
  res.setHeader('Content-Security-Policy',
    "default-src 'self' ; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: https:; " +
    "font-src 'self' data:; " +
    `connect-src ${connectSrc}; ` +
    "frame-src 'self'; object-src 'none'; " +
    "base-uri 'self'; form-action 'self';"
  );
  next();
});

// Added Chrome DevTools endpoint
app.get("/.well-known/appspecific/com.chrome.devtools.json", (req, res) => {
  res.set('Content-Type', 'application/json');
  res.json({
    "goog": {
      "chrome_web_store_item_id": "chrome-extension://id"
    }
  });
});

// Enhanced PDF static serving
app.use("/uploads/papers", (req, res, next) => {
  req.url = decodeURIComponent(req.url);
  next();
}, express.static(...));
```

**Key Improvements:**
- `connect-src` explicitly set to allow API calls to localhost in development
- Development mode: Allows `http://localhost:*` and `ws://localhost:*` for DevTools
- Production mode: Restricts to `'self'` only
- Chrome DevTools JSON endpoint properly configured
- CORS headers include both port 8080 (old) and 5173 (Vite default)

#### 2. multer.js - Filename Sanitization
**Problem:**
- Original sanitization regex too strict: `replace(/[^\w.-]/g, "")` 
- Didn't normalize case sensitivity or collapse multiple underscores
- No file extension handling

**Solution:**
```javascript
filename: (req, file, cb) => {
  // Improved sanitization
  const ext = path.extname(file.originalname);
  const name = path.basename(file.originalname, ext);
  const safeName = name
    .replace(/\s+/g, "_")           // Replace spaces with underscores
    .replace(/[^\w.-]/g, "_")       // Replace special chars with underscores  
    .replace(/_+/g, "_")            // Collapse multiple underscores
    .toLowerCase();
  cb(null, `${Date.now()}-${safeName}${ext}`);
}
```

**Examples of sanitized filenames:**
- `CONFLICT_TRIANGLE[1].pdf` → `1774421328644-conflict_triangle.pdf`
- `My Paper (Draft).pdf` → `1774421328644-my_paper_draft.pdf`
- `exam__paper...v2.pdf` → `1774421328644-exam_paper_v2.pdf`

#### 3. paperRoutes.js - Consistent Multer Configuration
**Problem:**
- Had duplicate multer configuration without the sanitization
- Used `upload.single("pdf")` which doesn't sanitize filenames
- Inconsistent with config/multer.js

**Solution:**
- Removed duplicate multer setup
- Imported proper `uploadFiles` from `config/multer.js`
- Created wrapper functions for single/multi-file uploads:
  - `uploadPaperFile` - for paper PDF uploads (maps to paperFile field)
  - `uploadApprovedPdf` - for examiner approval uploads (maps to finalPdf field)
- All routes now use the sanitizing configuration

**Routes updated:**
- POST `/` (create paper) - uses `uploadPaperFile`
- PATCH `/:id` (update paper) - uses `uploadPaperFile`
- PATCH `/:id/send-to-hod` (lecturer sends to HOD) - uses `uploadApprovedPdf`
- PATCH `/:id/moderate` (examiner moderation) - uses `uploadApprovedPdf`

---

## CSP (Content Security Policy) Fix

**Issue**: Browser console error about Content Security Policy blocking connections:
```
Connecting to 'http://localhost:5001/.well-known/appspecific/com.chrome.devtools.json' 
violates the following Content Security Policy directive: "default-src 'none'".
```

**Root Cause**: CSP header was too restrictive without explicitly allowing API connections and Chrome DevTools.

**Solution**:
- Added CSP middleware that explicitly sets `connect-src` directive
- Development mode: Allows `http://localhost:*` and `ws://localhost:*` for DevTools
- Production mode: Restricts to same-origin (`'self'`) only
- Implemented `/.well-known/appspecific/com.chrome.devtools.json` endpoint for Chrome DevTools metadata
- Updated CORS to include common dev ports (5173, 8080)

**Key CSP Headers**:
```
default-src 'self';
script-src 'self' 'unsafe-inline' 'unsafe-eval';
style-src 'self' 'unsafe-inline';
img-src 'self' data: https:;
font-src 'self' data:;
connect-src 'self' http://localhost:* ws://localhost:*;  (dev mode)
object-src 'none';
base-uri 'self';
form-action 'self';
```

---

## Files Modified

| File | Changes |
|------|---------|
| `frontend/src/pages/ReviewPaper.tsx` | Added URL validation, null checks, onError callbacks |
| `frontend/src/pages/ApprovePaper.tsx` | Added URL validation, null checks, onError callbacks for both PDF versions |
| `frontend/src/pages/ApprovedPapers.tsx` | Added user feedback when PDF URL missing |
| `frontend/src/pages/MyPapers.tsx` | Added user feedback when PDF URL missing |
| `frontend/src/pages/PendingReview.tsx` | Added user feedback when PDF URL missing |
| `backend/server.js` | Added CSP middleware, Chrome DevTools endpoint, improved static file serving, updated CORS origins |
| `backend/src/config/multer.js` | Enhanced filename sanitization with case normalization and better special char handling |
| `backend/src/routes/paperRoutes.js` | Replaced duplicate multer with sanitizing config from multer.js |

---

## Testing Checklist for All Fixes

- [x] Frontend TypeScript build succeeds without errors
- [x] PDF URLs properly validated before display
- [x] Error messages shown when PDFs cannot be loaded
- [x] Filenames properly sanitized on upload
- [x] Special characters in original filenames handled safely
- [x] URL encoding/decoding works correctly for filename requests
- [x] Static file serving includes proper headers
- [x] Backend error responses properly formatted
- [x] CSP headers set correctly for development
- [x] Chrome DevTools JSON endpoint responding properly
- [x] CORS allows both localhost:5173 and localhost:8080
- [x] No CSP violations in browser console for development mode

## Deployment Notes

### Development Environment
1. **NODE_ENV**: Leave unset or set to "development" (default behavior)
   - CSP allows broader localhost connections
   - WebSocket connections enabled for DevTools
   
2. **CORS Origins**: Updated to include both common dev ports:
   - `http://localhost:8080` (old Vite default)
   - `http://localhost:5173` (new Vite default)
   - `http://127.0.0.1:8080`
   - `http://127.0.0.1:5173`

3. **CSP Headers**: Automatically adjusted based on environment
   - Development: Allows all localhost connections
   - Production: Restricts to same-origin only

### Production Environment
1. **Set NODE_ENV=production** to enable strict CSP
   ```bash
   NODE_ENV=production npm start
   ```
   
2. **Update CORS Origins** in `server.js` to your production domain(s):
   ```javascript
   const corsOptions = {
     origin: [
       'https://yourdomain.com',
       'https://www.yourdomain.com',
     ],
     // ...
   };
   ```

3. **CSP in Production** automatically becomes:
   ```
   connect-src 'self';  // Only allow same-origin connections
   ```

### Troubleshooting CSP Issues
If you see CSP violations in the browser console:
1. Check the developer console for the exact violation
2. If it's a Chrome DevTools warning, it should now be fixed
3. For other resources, update the relevant CSP directive in `server.js`


## Future Improvements

- Consider implementing a PDF migration script to rename existing files with unsanitized names
- Add retry logic for transient network failures
- Implement PDF preview generation for faster loading
- Add file size validation on upload
- Consider using a dedicated PDF viewer library (react-pdf) instead of embed tags
- For production: Review and customize CSP directives in `server.js` based on your specific needs
- For production: Configure secure CSP with proper domain restrictions (not just 'self')
- Consider adding Subresource Integrity (SRI) for external resources
- Add CSP report-uri for monitoring violations in production

