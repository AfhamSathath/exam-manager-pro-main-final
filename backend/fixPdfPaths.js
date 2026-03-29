import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import Paper from "./src/models/paperModel.js";

// Load environment variables
dotenv.config();

const MIGRATE_PDF_PATHS = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log("Connected to MongoDB for PDF path migration");

    // Find all papers with PDF URLs
    const papers = await Paper.find({
      $or: [
        { pdfUrl: { $exists: true, $ne: null } },
        { approvedPdfUrl: { $exists: true, $ne: null } }
      ]
    });

    console.log(`Found ${papers.length} papers to check`);

    const uploadsDir = path.join(process.cwd(), "uploads/papers");

    for (const paper of papers) {
      console.log(`\nProcessing paper: ${paper._id} - ${paper.courseName}`);

      // Check pdfUrl
      if (paper.pdfUrl) {
        const currentPath = path.join(uploadsDir, path.basename(paper.pdfUrl));
        console.log(`  Current pdfUrl: ${paper.pdfUrl}`);
        console.log(`  File exists: ${fs.existsSync(currentPath)}`);

        // If file doesn't exist but has special chars, try to find the actual file
        if (!fs.existsSync(currentPath) && (paper.pdfUrl.includes('[') || paper.pdfUrl.includes(']'))) {
          // Look for files with similar names
          const files = fs.readdirSync(uploadsDir);
          const baseName = path.basename(paper.pdfUrl, path.extname(paper.pdfUrl));
          const ext = path.extname(paper.pdfUrl);

          // Try to find a file that matches the pattern (ignoring timestamp)
          const expectedBaseName = baseName.split('-').slice(1).join('-'); // Remove timestamp part
          console.log(`  Looking for files containing: ${expectedBaseName}`);

          const matchingFile = files.find(file => {
            const fileBase = path.basename(file, path.extname(file)).split('-').slice(1).join('-'); // Remove timestamp
            return fileBase === expectedBaseName && path.extname(file) === ext;
          });

          if (matchingFile) {
            console.log(`  Found matching file: ${matchingFile}`);
            const correctPath = `uploads/papers/${matchingFile}`;
            console.log(`  Updating pdfUrl from ${paper.pdfUrl} to ${correctPath}`);

            // Update the database
            await Paper.findByIdAndUpdate(paper._id, { pdfUrl: correctPath });
            console.log(`  ✓ Updated pdfUrl in database`);
          }
        }
      }

      // Check approvedPdfUrl
      if (paper.approvedPdfUrl) {
        const currentPath = path.join(uploadsDir, path.basename(paper.approvedPdfUrl));
        console.log(`  Current approvedPdfUrl: ${paper.approvedPdfUrl}`);
        console.log(`  File exists: ${fs.existsSync(currentPath)}`);

        // If file doesn't exist but has special chars, try to find the actual file
        if (!fs.existsSync(currentPath) && (paper.approvedPdfUrl.includes('[') || paper.approvedPdfUrl.includes(']'))) {
          // Look for files with similar names
          const files = fs.readdirSync(uploadsDir);
          const baseName = path.basename(paper.approvedPdfUrl, path.extname(paper.approvedPdfUrl));
          const ext = path.extname(paper.approvedPdfUrl);

          // Try to find a file that matches the pattern (ignoring timestamp)
          const expectedBaseName = baseName.split('-').slice(1).join('-'); // Remove timestamp part
          console.log(`  Looking for approved files containing: ${expectedBaseName}`);

          const matchingFile = files.find(file => {
            const fileBase = path.basename(file, path.extname(file)).split('-').slice(1).join('-'); // Remove timestamp
            return fileBase === expectedBaseName && path.extname(file) === ext;
          });

          if (matchingFile) {
            console.log(`  Found matching approved file: ${matchingFile}`);
            const correctPath = `uploads/papers/${matchingFile}`;
            console.log(`  Updating approvedPdfUrl from ${paper.approvedPdfUrl} to ${correctPath}`);

            // Update the database
            await Paper.findByIdAndUpdate(paper._id, { approvedPdfUrl: correctPath });
            console.log(`  ✓ Updated approvedPdfUrl in database`);
          } else {
            console.log(`  No matching approved file found for pattern: ${expectedBaseName}`);
          }
        }
      }
    }

    console.log("\nMigration completed");
    process.exit(0);

  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
};

MIGRATE_PDF_PATHS();