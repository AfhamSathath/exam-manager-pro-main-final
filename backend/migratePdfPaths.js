#!/usr/bin/env node

/**
 * Migration script to convert absolute PDF paths to relative paths
 * Run this once to migrate existing PDF paths in the database
 * 
 * Usage: node migratePdfPaths.js
 */

import mongoose from "mongoose";
import dotenv from "dotenv";
import Paper from "./src/models/paperModel.js";

dotenv.config();

const migratePdfPaths = async () => {
  try {
    console.log("Connecting to database...");
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to MongoDB");

    // Find all papers with non-relative PDF paths
    const papers = await Paper.find({});
    console.log(`Found ${papers.length} papers to check`);

    let updatedCount = 0;
    let skippedCount = 0;

    for (const paper of papers) {
      if (!paper.pdfUrl) {
        skippedCount++;
        continue;
      }

      const normalized = paper.pdfUrl.replace(/\\/g, "/");

      // Check if path is already relative and starts with uploads/papers
      if (normalized.startsWith("uploads/papers")) {
        console.log(`✓ Already migrated: ${paper._id}`);
        skippedCount++;
        continue;
      }

      // Extract the relative path
      let newPath = normalized;

      // If it's an absolute path, extract the uploads/papers part
      const uploadsIndex = normalized.toLowerCase().indexOf("uploads/papers");
      if (uploadsIndex >= 0) {
        newPath = normalized.slice(uploadsIndex);
      } else {
        // If we can't find uploads/papers in the path, try to use just the filename
        const fileName = normalized.split("/").pop();
        if (fileName) {
          newPath = `uploads/papers/${fileName}`;
        } else {
          console.log(`✗ Could not migrate: ${paper._id} - Invalid path format`);
          skippedCount++;
          continue;
        }
      }

      // Update the paper
      paper.pdfUrl = newPath;
      await paper.save();
      console.log(`✓ Migrated: ${paper._id}`);
      console.log(`  Old: ${normalized}`);
      console.log(`  New: ${newPath}`);
      updatedCount++;
    }

    console.log(`\nMigration complete!`);
    console.log(`Updated: ${updatedCount} papers`);
    console.log(`Skipped: ${skippedCount} papers`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error("Migration error:", err.message);
    process.exit(1);
  }
};

// Run the migration
migratePdfPaths();
