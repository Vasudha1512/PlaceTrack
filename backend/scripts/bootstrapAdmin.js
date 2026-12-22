import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { connectDB } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Load environment variables strictly from the ignored backend/.env file
dotenv.config({ path: path.join(__dirname, '../.env') });

/**
 * PlaceTrack - Secure Administrator Account Bootstrap Provisioner
 *
 * Security Standard:
 *   Credentials MUST be supplied via environment variables in the ignored backend/.env file:
 *     ADMIN_EMAIL=admin@institution.edu
 *     ADMIN_PASSWORD=YourStrongSecretPassword123!
 *   
 *   CLI password arguments (--password) are intentionally disabled to prevent
 *   credential leakage in shell histories (.bash_history, PSReadLine) or OS process tables (ps, tasklist).
 *
 * Execution:
 *   npm --prefix backend run bootstrap:admin
 */
async function bootstrapAdmin() {
  console.log('====================================================');
  console.log('   PLACETRACK: ADMINISTRATOR ACCOUNT BOOTSTRAP       ');
  console.log('====================================================\n');

  // Read credentials strictly from environment variables
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error('❌ Error: Administrator provisioning credentials not found in environment.');
    console.log('\nPlease configure credentials in your backend/.env file:');
    console.log('  ADMIN_EMAIL=admin@institution.edu');
    console.log('  ADMIN_PASSWORD=YourStrongSecretPassword123!\n');
    console.log('Then execute: npm --prefix backend run bootstrap:admin\n');
    console.log('Note: Passing passwords via CLI arguments is disabled for process and history security.\n');
    process.exit(1);
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;

  if (!emailRegex.test(normalizedEmail)) {
    console.error(`❌ Error: '${email}' is not a valid institutional email address.`);
    process.exit(1);
  }

  if (password.length < 6) {
    console.error('❌ Error: Administrator password must be at least 6 characters long.');
    process.exit(1);
  }

  try {
    await connectDB();

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      console.log(`⚠️ Notice: An account with email '${normalizedEmail}' already exists.`);
      console.log(`   Account Role: '${existingUser.role}' | Active Status: ${existingUser.isActive}`);
      console.log('   Creation aborted safely to prevent accidental overwrites or unauthorized role alterations.\n');
      await mongoose.connection.close();
      process.exit(0);
    }

    // Create Admin account (hashes password securely via User model pre('save') hook)
    const adminUser = await User.create({
      email: normalizedEmail,
      password: password,
      role: 'admin',
      isActive: true,
      isEmailVerified: true
    });

    console.log(`✅ Success: Administrator account provisioned successfully!`);
    console.log(`   User ID : ${adminUser._id}`);
    console.log(`   Email   : ${adminUser.email}`);
    console.log(`   Role    : ${adminUser.role}`);
    console.log(`   Created : ${adminUser.createdAt.toISOString()}\n`);
    console.log('🔐 Credentials have been hashed with bcrypt. Secrets are not displayed in logs or console.\n');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Fatal error during admin bootstrap:', error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
}

bootstrapAdmin();
