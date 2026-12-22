import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import mongoose from 'mongoose';
import { getActiveDatabaseName } from '../config/dbContext.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STORAGE_ROOT = path.resolve(__dirname, '..', 'storage', 'resumes');
const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;
const TEMPLATE_VERSION = 'ats-v1';

// Subtle PlaceTrack palette (Navy & Primary Blue)
const COLORS = {
  navy: '#142B4A',
  blue: '#2563EB',
  text: '#1E293B',
  muted: '#475569',
  subtle: '#64748B',
  rule: '#CBD5E1'
};

/**
 * Sanitize MongoDB database name to isolate file storage directories safely
 * @param {string} [dbName]
 * @returns {string}
 */
export const getSafeDbNamespace = (dbName) => {
  const raw = String(dbName || getActiveDatabaseName() || 'placetrack').trim();
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_');
  return clean || 'placetrack';
};

/**
 * Resolve and confine storage directory strictly inside backend/storage/resumes/<dbName>
 * @param {string} [dbName]
 * @returns {string}
 */
export const getResumeStorageDir = (dbName) => {
  const ns = getSafeDbNamespace(dbName);
  const resolved = path.resolve(STORAGE_ROOT, ns);
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) {
    throw new Error('Invalid storage namespace path.');
  }
  return resolved;
};

/**
 * Validate immutable Mongo ObjectId string and resolve internal PDF path safely
 * @param {string} studentId
 * @param {string} [dbName]
 * @returns {string}
 */
export const resolveStudentResumePath = (studentId, dbName) => {
  const idStr = String(studentId || '').trim();
  if (!OBJECT_ID_REGEX.test(idStr)) {
    throw new Error('Invalid student identifier for resume storage.');
  }
  const dir = getResumeStorageDir(dbName);
  const filePath = path.resolve(dir, `${idStr}.pdf`);
  if (!filePath.startsWith(dir + path.sep)) {
    throw new Error('Resolved path escapes resume storage directory.');
  }
  return filePath;
};

/**
 * Build a safe, clean download filename such as "Vasudha_Ghadi_Resume.pdf"
 * @param {Object} student
 * @returns {string}
 */
export const buildDownloadResumeFilename = (student) => {
  const sp = student?.studentProfile || {};
  const rawName = String(sp.fullName || student?.displayName || 'Candidate').trim();
  const safeBase = rawName
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${safeBase || 'Candidate'}_Resume.pdf`;
};

/**
 * Extract normalized candidate data strictly from actual MongoDB fields
 * Never fabricates projects, experience, certifications, or institutions
 * @param {Object} student
 */
export const extractCandidateResumeData = (student) => {
  const sp = student?.studentProfile || {};
  const fullName = String(sp.fullName || student?.displayName || '').trim() || 'Student Candidate';
  const email = String(student?.email || '').trim();
  const phoneNumber = String(sp.phoneNumber || '').trim();
  const rollNumber = String(sp.rollNumber || '').trim();
  const department = String(sp.department || '').trim();

  const rawYear = sp.graduationYear;
  const graduationYear =
    rawYear !== undefined && rawYear !== null && rawYear !== '' && !Number.isNaN(Number(rawYear))
      ? Number(rawYear)
      : null;

  const rawCGPA = sp.CGPA !== undefined ? sp.CGPA : sp.cgpa;
  const cgpa =
    rawCGPA !== undefined && rawCGPA !== null && rawCGPA !== '' && !Number.isNaN(Number(rawCGPA))
      ? Number(rawCGPA)
      : null;

  const rawBacklogs = sp.backlogs;
  const backlogs =
    rawBacklogs !== undefined && rawBacklogs !== null && rawBacklogs !== '' && !Number.isNaN(Number(rawBacklogs))
      ? Number(rawBacklogs)
      : null;

  const skills = Array.isArray(sp.skills)
    ? sp.skills.map((s) => String(s || '').trim()).filter(Boolean)
    : [];

  return {
    id: String(student?._id || ''),
    fullName,
    email,
    phoneNumber,
    rollNumber,
    department,
    graduationYear,
    cgpa,
    backlogs,
    skills
  };
};

/**
 * Compute deterministic SHA-256 digest of resume-relevant DB fields + template version
 * @param {Object} candidateData
 * @returns {string}
 */
export const computeResumeDigest = (candidateData) => {
  const canonical = {
    v: TEMPLATE_VERSION,
    fullName: candidateData.fullName,
    email: candidateData.email,
    phoneNumber: candidateData.phoneNumber,
    rollNumber: candidateData.rollNumber,
    department: candidateData.department,
    graduationYear: candidateData.graduationYear,
    cgpa: candidateData.cgpa !== null ? Number(candidateData.cgpa.toFixed(2)) : null,
    backlogs: candidateData.backlogs,
    skills: candidateData.skills
  };
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex').slice(0, 24);
};

/**
 * Build a concise, factual academic profile sentence strictly from stored DB fields
 * @param {Object} data
 * @returns {string}
 */
const buildConciseAcademicSummary = (data) => {
  const fragments = [];
  if (data.department && data.graduationYear) {
    fragments.push(`${data.department} undergraduate candidate (Class of ${data.graduationYear})`);
  } else if (data.department) {
    fragments.push(`${data.department} undergraduate candidate`);
  } else if (data.graduationYear) {
    fragments.push(`Undergraduate candidate (Class of ${data.graduationYear})`);
  }

  if (data.cgpa !== null && data.backlogs !== null) {
    const backlogLabel = data.backlogs === 0 ? '0 active backlogs' : `${data.backlogs} active backlog${data.backlogs === 1 ? '' : 's'}`;
    fragments.push(`with a cumulative CGPA of ${data.cgpa.toFixed(2)}/10.00 and ${backlogLabel}`);
  } else if (data.cgpa !== null) {
    fragments.push(`with a cumulative CGPA of ${data.cgpa.toFixed(2)}/10.00`);
  } else if (data.backlogs !== null) {
    const backlogLabel = data.backlogs === 0 ? '0 active backlogs' : `${data.backlogs} active backlog${data.backlogs === 1 ? '' : 's'}`;
    fragments.push(`with ${backlogLabel}`);
  }

  if (fragments.length === 0) return '';
  const sentence = fragments.join(' ');
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
};

/**
 * Ensure vertical room on page, breaking cleanly when near bottom margin
 * @param {PDFDocument} doc
 * @param {number} neededHeight
 */
const ensurePageSpace = (doc, neededHeight = 60) => {
  if (doc.y + neededHeight > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
  }
};

/**
 * Render an ATS-friendly section heading with subtle horizontal rule
 * @param {PDFDocument} doc
 * @param {string} title
 */
const renderSectionHeading = (doc, title) => {
  ensurePageSpace(doc, 48);
  const startX = doc.page.margins.left;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc.moveDown(0.6);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.navy)
    .text(title.toUpperCase(), startX, doc.y, { width: contentWidth, characterSpacing: 0.6 });

  const lineY = doc.y + 3;
  doc
    .moveTo(startX, lineY)
    .lineTo(startX + contentWidth, lineY)
    .lineWidth(0.9)
    .strokeColor(COLORS.rule)
    .stroke();

  doc.y = lineY + 8;
};

/**
 * Render candidate ATS PDF bytes using PDFKit (single-column, selectable text)
 * @param {Object} student
 * @returns {Promise<{ buffer: Buffer, digest: string, data: Object }>}
 */
export const renderCandidateResumeBuffer = (student) => {
  const data = extractCandidateResumeData(student);
  const digest = computeResumeDigest(data);

  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 48, bottom: 48, left: 48, right: 48 },
      compress: false,
      info: {
        Title: `${data.fullName} - Candidate Resume`,
        Author: data.fullName,
        Subject: 'PlaceTrack ATS Candidate Resume',
        Keywords: `placetrack-digest:${digest}`
      }
    });

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => {
      resolve({
        buffer: Buffer.concat(chunks),
        digest,
        data
      });
    });
    doc.on('error', reject);

    const startX = doc.page.margins.left;
    const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    // Subtle top accent bar matching PlaceTrack Blue
    doc.rect(startX, 34, contentWidth, 3).fill(COLORS.blue);

    // 1. Header — Candidate Name
    doc.y = 48;
    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor(COLORS.navy)
      .text(data.fullName, startX, doc.y, { width: contentWidth });

    // Contact & Identifier metadata line
    const contactParts = [];
    if (data.email) contactParts.push(data.email);
    if (data.phoneNumber) contactParts.push(data.phoneNumber);
    if (data.rollNumber) contactParts.push(`Roll No: ${data.rollNumber}`);

    if (contactParts.length > 0) {
      doc.moveDown(0.25);
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor(COLORS.muted)
        .text(contactParts.join('  |  '), startX, doc.y, { width: contentWidth });
    }

    const subtitleParts = [];
    if (data.department) subtitleParts.push(data.department);
    if (data.graduationYear) subtitleParts.push(`Class of ${data.graduationYear}`);

    if (subtitleParts.length > 0) {
      doc.moveDown(0.15);
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(COLORS.blue)
        .text(subtitleParts.join('  •  '), startX, doc.y, { width: contentWidth });
    }

    // Divider under header
    doc.moveDown(0.5);
    doc
      .moveTo(startX, doc.y)
      .lineTo(startX + contentWidth, doc.y)
      .lineWidth(1.2)
      .strokeColor(COLORS.navy)
      .stroke();
    doc.y += 10;

    // 2. Concise Academic Profile Summary (strictly DB-derived)
    const academicSummary = buildConciseAcademicSummary(data);
    if (academicSummary) {
      renderSectionHeading(doc, 'Academic Profile');
      doc
        .font('Helvetica')
        .fontSize(10.5)
        .fillColor(COLORS.text)
        .text(academicSummary, startX, doc.y, { width: contentWidth, lineGap: 3 });
    }

    // 3. Academic Details (single-column ATS lines, omitting missing fields)
    const academicRows = [];
    if (data.rollNumber) academicRows.push(['Roll Number', data.rollNumber]);
    if (data.department) academicRows.push(['Department', data.department]);
    if (data.graduationYear) academicRows.push(['Graduation Year', String(data.graduationYear)]);
    if (data.cgpa !== null) academicRows.push(['CGPA', `${data.cgpa.toFixed(2)} / 10.00`]);
    if (data.backlogs !== null) {
      academicRows.push([
        'Active Backlogs',
        data.backlogs === 0 ? '0 (Clear Academic Record)' : String(data.backlogs)
      ]);
    }

    if (academicRows.length > 0) {
      renderSectionHeading(doc, 'Academic Record');
      for (const [label, value] of academicRows) {
        ensurePageSpace(doc, 22);
        const rowY = doc.y;
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor(COLORS.muted)
          .text(`${label}:`, startX, rowY, { width: 135, continued: false });

        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor(COLORS.text)
          .text(value, startX + 140, rowY, { width: contentWidth - 140 });

        doc.y = Math.max(doc.y + 4, rowY + 17);
      }
    }

    // 4. Technical Skills (handles long lists & automatic multi-page overflow cleanly)
    if (data.skills.length > 0) {
      renderSectionHeading(doc, 'Technical Skills');
      const bulletThreshold = 18;
      if (data.skills.length <= bulletThreshold) {
        doc
          .font('Helvetica')
          .fontSize(10.5)
          .fillColor(COLORS.text)
          .text(data.skills.join('  •  '), startX, doc.y, {
            width: contentWidth,
            lineGap: 4
          });
      } else {
        for (const skill of data.skills) {
          ensurePageSpace(doc, 20);
          doc
            .font('Helvetica')
            .fontSize(10)
            .fillColor(COLORS.text)
            .text(`•  ${skill}`, startX + 6, doc.y, {
              width: contentWidth - 6,
              lineGap: 2
            });
        }
      }
    }

    // Minimal ATS footer note identifying source without fake claims
    ensurePageSpace(doc, 32);
    doc.moveDown(1.1);
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.subtle)
      .text(
        'Candidate academic summary generated from verified PlaceTrack profile records.',
        startX,
        doc.y,
        { width: contentWidth }
      );

    doc.end();
  });
};

/**
 * Check if existing PDF on disk is valid and matches current candidate digest
 * @param {string} filePath
 * @param {string} digest
 * @returns {Promise<boolean>}
 */
const isExistingPdfUpToDate = async (filePath, digest) => {
  try {
    const buf = await fs.promises.readFile(filePath);
    if (buf.length < 100 || buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return false;
    }
    return buf.includes(`placetrack-digest:${digest}`);
  } catch {
    return false;
  }
};

/**
 * Generate or verify a candidate's unique PDF resume on disk inside DB-isolated folder
 * Regenerates safely on-demand if missing or stale; skips write if identical PDF already exists
 * @param {Object} student
 * @param {Object} [options]
 * @param {string} [options.dbName]
 * @param {boolean} [options.force=false]
 * @returns {Promise<{ filePath: string, downloadFilename: string, digest: string, regenerated: boolean }>}
 */
export const ensureCandidateResumePdf = async (student, { dbName, force = false } = {}) => {
  if (!student || !student._id) {
    throw new Error('Valid student document is required to generate a resume.');
  }

  const filePath = resolveStudentResumePath(student._id, dbName);
  const dir = path.dirname(filePath);
  const downloadFilename = buildDownloadResumeFilename(student);
  const data = extractCandidateResumeData(student);
  const digest = computeResumeDigest(data);

  if (!force && (await isExistingPdfUpToDate(filePath, digest))) {
    return {
      filePath,
      downloadFilename,
      digest,
      regenerated: false
    };
  }

  await fs.promises.mkdir(dir, { recursive: true });
  const { buffer } = await renderCandidateResumeBuffer(student);

  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  await fs.promises.writeFile(tempPath, buffer);
  await fs.promises.rename(tempPath, filePath);

  return {
    filePath,
    downloadFilename,
    digest,
    regenerated: true
  };
};

export default {
  getSafeDbNamespace,
  getResumeStorageDir,
  resolveStudentResumePath,
  buildDownloadResumeFilename,
  extractCandidateResumeData,
  computeResumeDigest,
  renderCandidateResumeBuffer,
  ensureCandidateResumePdf
};
