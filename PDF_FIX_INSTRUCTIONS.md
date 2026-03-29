# PDF Display Fix - Complete Solution

## Problem
PDFs stored in `http://localhost:5001/uploads/papers/` were not displaying due to:
1. Absolute file paths stored in database (e.g., `E:/exam-manager-pro-main-main/uploads/papers/file.pdf`)
2. Incorrect path normalization in the frontend URL construction
3. CORS and static file serving configuration issues

## Solution Applied

### 1. Backend Changes

#### server.js
- ✅ Added `fs` import for file system operations
- ✅ Improved CORS configuration with explicit origin list
- ✅ Fixed static file serving for `/uploads/papers` endpoint
- ✅ Added debug endpoint (`/api/debug/pdf/:filename`) to test file access

#### paperController.js
- ✅ Modified `createPaper()` to store relative paths: `uploads/papers/filename.pdf`
- ✅ Modified `updatePaper()` to handle relative paths correctly
- ✅ Modified `deletePaper()` to construct full paths for file deletion
- ✅ Added `path` import for proper path handling

#### package.json
- ✅ Added migration script: `npm run migrate-pdfs`

### 2. Frontend Changes

#### lib/utils.ts - makePaperPdfUrl()
- ✅ Properly handles relative paths starting with `uploads/papers`
- ✅ Maintains backward compatibility with absolute paths
- ✅ Constructs proper URLs: `http://localhost:5001/uploads/papers/filename.pdf`
- ✅ Handles filenames with spaces and special characters

## Setup Instructions

### Step 1: Update Backend Configuration
All backend files have been updated. No additional changes needed.

### Step 2: Migrate Existing PDF Paths (for papers already in database)
Run the migration script to convert absolute paths to relative paths:

```bash
cd backend
npm run migrate-pdfs
```

This will:
- Find all papers with absolute paths in the database
- Convert them to relative paths format: `uploads/papers/filename.pdf`
- Display progress for each paper migrated

### Step 3: Restart the Backend Server
```bash
cd backend
npm start
```

The server should start without errors on port 5001.

### Step 4: Restart the Frontend
```bash
cd frontend
npm run dev
```

## Testing

### Test 1: Upload a New Paper
1. Navigate to the application
2. Create a new paper with a PDF upload
3. The PDF should be stored as a relative path automatically

### Test 2: View Existing PDFs
1. Navigate to any paper detail page
2. The PDF viewer should load without errors
3. URL in browser address bar should show: `http://localhost:5001/uploads/papers/filename.pdf`

### Test 3: Debug File Access
Open browser Developer Tools (F12) and check:
1. Network tab - PDF request should return 200 status
2. Console - should show "Failed to load resource..." error is now resolved

### Test 4: Multi-User Access
1. Multiple users should be able to view the same PDF
2. Only authorized users (owner, examiner, HOD, etc.) should have access
3. Authorization is checked at the API level before serving PDF

## File Locations

### Backend
- `backend/server.js` - Static file serving configuration
- `backend/src/controllers/paperController.js` - PDF path storage logic
- `backend/migratePdfPaths.js` - Migration script

### Frontend
- `frontend/src/lib/utils.ts` - URL construction function
- `frontend/src/pages/PaperDetail.tsx` - PDF display component

### Data
- `backend/uploads/papers/` - Where PDF files are actually stored

## Common Issues & Solutions

### Issue: 404 Not Found Error
- **Cause**: PDF file doesn't exist in uploads/papers directory
- **Solution**: Check if file exists using the debug endpoint:
  ```
  http://localhost:5001/api/debug/pdf/1774331396113-Problem%20Sheet%20-%20%2001%20cisco.pdf
  ```

### Issue: CORS Errors
- **Cause**: Frontend origin not whitelisted in CORS configuration
- **Solution**: Add frontend URL to `corsOptions.origin` array in `server.js`

### Issue: PDF Still Shows Old Absolute Paths
- **Cause**: Database not migrated yet
- **Solution**: Run `npm run migrate-pdfs` in backend directory

### Issue: "Failed to load PDF document"
- **Cause**: Browser can't access the PDF file URL
- **Solution**: 
  1. Check Network tab in DevTools
  2. Verify PDF file exists in `backend/uploads/papers/`
  3. Check backend server is running on port 5001

## Verify All Changes

1. ✅ `backend/server.js` - Has `fs` import and static file serving
2. ✅ `backend/src/controllers/paperController.js` - Uses relative paths
3. ✅ `frontend/src/lib/utils.ts` - Properly constructs PDF URLs
4. ✅ `backend/package.json` - Has migrate-pdfs script
5. ✅ `backend/uploads/papers/` - Directory exists with PDF files

## Next Steps

1. Run the migration script: `npm run migrate-pdfs`
2. Restart the backend: `npm start`
3. Test PDF access in the application
4. Check browser console for any remaining errors
5. Contact support if issues persist
