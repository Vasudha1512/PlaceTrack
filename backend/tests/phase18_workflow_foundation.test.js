/**
 * PlaceTrack - Phase 18 Backend Workflow Foundation Test Suite
 * Executes strictly against an isolated database ('placetrack_phase18_test')
 * so primary 'placetrack' and demo 'placetrack_demo' databases remain untouched.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import { User, Company, PlacementDrive, Application, Notification } from '../models/index.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import studentRoutes from '../routes/student.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import { createNotification } from '../services/notification.service.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateToken } from '../utils/jwt.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_phase18_test';

async function runPhase18Tests() {
  console.log('================================================================');
  console.log('   PHASE 18 - BACKEND WORKFLOW FOUNDATION TEST SUITE            ');
  console.log('================================================================\n');

  const results = [];
  const record = (category, name, passed, details = '') => {
    results.push({ category, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [${category}] ${name}${details ? ' - ' + details : ''}`);
  };

  let server = null;

  try {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();

    record(
      'DB Isolation',
      'Connected strictly to isolated placetrack_phase18_test database',
      mongoose.connection.name === 'placetrack_phase18_test',
      `DB=${mongoose.connection.name}`
    );

    const app = express();
    app.use(cors({ origin: true, credentials: true }));
    app.use(express.json());
    app.use('/api/v1/companies', companyRoutes);
    app.use('/api/v1/drives', driveRoutes);
    app.use('/api/v1/applications', applicationRoutes);
    app.use('/api/v1/students', studentRoutes);
    app.use('/api/v1/admin', adminRoutes);
    app.use('/api/v1/notifications', notificationRoutes);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const api = async (urlPath, options = {}) => {
      const res = await fetch(`${baseUrl}${urlPath}`, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
      });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    };

    // Seed isolated users
    const tpoAdmin = await User.create({
      email: 'tpo.p18@placetrack.test',
      password: 'ValidPassword123!',
      role: 'admin',
      isActive: true,
      isEmailVerified: true
    });
    const recruiter1 = await User.create({
      email: 'rec1.p18@placetrack.test',
      password: 'ValidPassword123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true
    });
    const recruiter2 = await User.create({
      email: 'rec2.p18@placetrack.test',
      password: 'ValidPassword123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true
    });
    const eligibleStudent = await User.create({
      email: 'elig.stu@placetrack.test',
      password: 'ValidPassword123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Eligible Candidate',
        rollNumber: 'P18-CSE-01',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.6,
        backlogs: 0,
        skills: ['React', 'Node.js', 'TypeScript'],
        resumeUrl: 'https://example.com/resumes/p18-elig.pdf'
      }
    });
    const eligibleStudent2 = await User.create({
      email: 'elig2.stu@placetrack.test',
      password: 'ValidPassword123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Second Candidate',
        rollNumber: 'P18-CSE-02',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.2,
        backlogs: 0,
        skills: ['React', 'Node.js', 'TypeScript'],
        resumeUrl: 'https://example.com/resumes/p18-elig2.pdf'
      }
    });
    const ineligibleStudent = await User.create({
      email: 'inelig.stu@placetrack.test',
      password: 'ValidPassword123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Ineligible Candidate',
        rollNumber: 'P18-ME-01',
        department: 'Mechanical Engineering',
        graduationYear: 2026,
        CGPA: 6.4,
        backlogs: 2,
        skills: ['AutoCAD'],
        resumeUrl: 'https://example.com/resumes/p18-inelig.pdf'
      }
    });

    const adminToken = generateToken({ id: tpoAdmin._id, role: 'admin', tokenVersion: 0 });
    const rec1Token = generateToken({ id: recruiter1._id, role: 'recruiter', tokenVersion: 0 });
    const rec2Token = generateToken({ id: recruiter2._id, role: 'recruiter', tokenVersion: 0 });
    const eligToken = generateToken({ id: eligibleStudent._id, role: 'student', tokenVersion: 0 });
    const elig2Token = generateToken({ id: eligibleStudent2._id, role: 'student', tokenVersion: 0 });
    const ineligToken = generateToken({ id: ineligibleStudent._id, role: 'student', tokenVersion: 0 });

    // ---------------------------------------------------------
    // 1. Company submission & TPO verification notifications
    // ---------------------------------------------------------
    const compCreate = await api('/api/v1/companies', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({
        companyName: 'Alpha Systems Demo',
        industry: 'Software',
        location: 'Mumbai',
        website: 'https://alpha.example.com'
      })
    });
    const company1Id = compCreate.data?.data?._id;
    const tpoCompNotifs = await Notification.find({
      recipient: tpoAdmin._id,
      type: 'company_submitted',
      relatedEntity: company1Id
    });
    record(
      'Notifications',
      'Company submission creates persistent TPO notification in MongoDB',
      compCreate.status === 201 && tpoCompNotifs.length === 1
    );

    // Unverified company cannot create drives
    const deadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const unverifiedCreate = await api('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({
        jobTitle: 'Blocked Unverified Drive',
        jobDescription: 'Cannot create before verification',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '10 LPA',
        jobLocation: 'Pune',
        applicationDeadline: deadline,
        status: 'draft'
      })
    });
    record(
      'Drive Approval',
      'Unverified company recruiter cannot create drive',
      unverifiedCreate.status === 403
    );

    // TPO approves company -> recruiter notified (and retry does not duplicate)
    const compApprove1 = await api(`/api/v1/companies/${company1Id}/verification`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'verified' })
    });
    const compApproveRetry = await api(`/api/v1/companies/${company1Id}/verification`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'verified' })
    });
    const recCompNotifs = await Notification.find({
      recipient: recruiter1._id,
      type: 'company_verified',
      relatedEntity: company1Id
    });
    record(
      'Notifications',
      'Company verification notifies recruiter once without duplicating on retry',
      compApprove1.status === 200 && compApproveRetry.status === 200 && recCompNotifs.length === 1
    );

    // Verify recruiter 2 company too (empty, for cross-recruiter isolation tests)
    const comp2 = await Company.create({
      companyName: 'Beta Corp Demo',
      recruiter: recruiter2._id,
      verificationStatus: 'verified'
    });

    // ---------------------------------------------------------
    // 2. Recruiter drive submission & bypass prevention
    // ---------------------------------------------------------
    const bypassActive = await api('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({
        jobTitle: 'Bypass Active Role',
        jobDescription: 'Should reject immediate active',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '12 LPA',
        jobLocation: 'Mumbai',
        applicationDeadline: deadline,
        status: 'active'
      })
    });
    const bypassApprovalField = await api('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({
        jobTitle: 'Bypass Approved Role',
        jobDescription: 'Should reject self-approval',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '12 LPA',
        jobLocation: 'Mumbai',
        applicationDeadline: deadline,
        status: 'draft',
        approvalStatus: 'approved'
      })
    });
    record(
      'Drive Security',
      'Recruiter cannot self-approve or immediately activate drive on creation',
      bypassActive.status === 403 && bypassApprovalField.status === 403
    );

    // Create two valid draft drives (Drive A to approve, Drive B to reject)
    const driveARes = await api('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({
        jobTitle: 'Frontend Developer',
        jobDescription: 'React and TypeScript engineering role',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'TypeScript'],
        package: '12 LPA',
        jobLocation: 'Mumbai',
        applicationDeadline: deadline,
        status: 'draft'
      })
    });
    const driveAId = driveARes.data?.data?._id;

    const driveBRes = await api('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({
        jobTitle: 'DevOps Engineer',
        jobDescription: 'Kubernetes and CI/CD engineering',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['Docker'],
        package: '11 LPA',
        jobLocation: 'Bangalore',
        applicationDeadline: deadline,
        status: 'draft'
      })
    });
    const driveBId = driveBRes.data?.data?._id;

    // Also create Drive C (approved & active, but high CGPA 9.5 so eligibleStudent is NOT eligible)
    const driveCRes = await api('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        company: company1Id,
        jobTitle: 'Principal AI Scientist',
        jobDescription: 'Requires 9.5 CGPA',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 9.5,
        maximumBacklogs: 0,
        requiredSkills: ['Python'],
        package: '24 LPA',
        jobLocation: 'Hyderabad',
        applicationDeadline: deadline,
        status: 'active'
      })
    });
    const driveCId = driveCRes.data?.data?._id;

    const tpoDriveSubNotifs = await Notification.find({
      recipient: tpoAdmin._id,
      type: 'drive_submitted',
      relatedEntity: driveAId
    });
    // Recruiter direct PATCH /status active & PATCH /approval must both fail
    const recActivatePending = await api(`/api/v1/drives/${driveAId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'active' })
    });
    const recSelfApprove = await api(`/api/v1/drives/${driveAId}/approval`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ approvalStatus: 'approved' })
    });
    record(
      'Drive Approval',
      'Recruiter draft drive starts pending, notifies TPO, and cannot be self-activated or self-approved',
      driveARes.status === 201 &&
        driveARes.data?.data?.approvalStatus === 'pending' &&
        tpoDriveSubNotifs.length === 1 &&
        recActivatePending.status === 403 &&
        recSelfApprove.status === 403
    );

    // ---------------------------------------------------------
    // 3. TPO Rejection Validation & Retention + Recruiter Resubmission
    // ---------------------------------------------------------
    const rejectMissingReason = await api(`/api/v1/drives/${driveBId}/approval`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ approvalStatus: 'rejected', rejectionReason: '   ' })
    });
    const rejectReasonText = 'Bond clause must be removed before student circulation.';
    const rejectValid = await api(`/api/v1/drives/${driveBId}/approval`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ approvalStatus: 'rejected', rejectionReason: rejectReasonText })
    });
    const recRejectNotifs = await Notification.find({
      recipient: recruiter1._id,
      type: 'drive_rejected',
      relatedEntity: driveBId
    });
    const recActivateRejected = await api(`/api/v1/drives/${driveBId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'active' })
    });
    record(
      'Drive Rejection',
      'TPO rejection validates reason, persists rejection metadata, notifies recruiter, and blocks activation',
      rejectMissingReason.status === 400 &&
        rejectValid.status === 200 &&
        rejectValid.data?.data?.approvalStatus === 'rejected' &&
        rejectValid.data?.data?.rejectionReason === rejectReasonText &&
        Boolean(rejectValid.data?.data?.reviewedBy) &&
        Boolean(rejectValid.data?.data?.reviewedAt) &&
        recRejectNotifs.length === 1 &&
        recActivateRejected.status === 403
    );

    // Before TPO approves Drive A, verify students cannot see Drive A or Drive B
    const stuPreApproveList = await api('/api/v1/drives', {
      headers: { Authorization: `Bearer ${eligToken}` }
    });
    const stuPreIds = (stuPreApproveList.data?.data || []).map((d) => String(d._id));
    const stuPreDetailA = await api(`/api/v1/drives/${driveAId}`, {
      headers: { Authorization: `Bearer ${eligToken}` }
    });
    const stuApplyUnapproved = await api(`/api/v1/applications/${driveAId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eligToken}` },
      body: JSON.stringify({})
    });
    record(
      'Visibility Gate',
      'Pending and rejected drives are hidden from students and blocked from application',
      !stuPreIds.includes(String(driveAId)) &&
        !stuPreIds.includes(String(driveBId)) &&
        stuPreDetailA.status === 403 &&
        stuApplyUnapproved.status === 400
    );

    // TPO approves Drive A (activates & notifies recruiter + eligible students only)
    const approveA = await api(`/api/v1/drives/${driveAId}/approval`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ approvalStatus: 'approved' })
    });
    // Retry approval should not duplicate notifications
    const approveARetry = await api(`/api/v1/drives/${driveAId}/approval`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ approvalStatus: 'approved' })
    });
    const recApproveNotifs = await Notification.find({
      recipient: recruiter1._id,
      type: 'drive_approved',
      relatedEntity: driveAId
    });
    const eligStuNotifs = await Notification.find({
      recipient: eligibleStudent._id,
      type: 'new_drive_eligible',
      relatedEntity: driveAId
    });
    const ineligStuNotifs = await Notification.find({
      recipient: ineligibleStudent._id,
      type: 'new_drive_eligible',
      relatedEntity: driveAId
    });
    record(
      'Drive Approval',
      'TPO approval activates drive, notifies recruiter & eligible students only, and prevents duplicate retries',
      approveA.status === 200 &&
        approveARetry.status === 200 &&
        approveA.data?.data?.approvalStatus === 'approved' &&
        approveA.data?.data?.status === 'active' &&
        recApproveNotifs.length === 1 &&
        eligStuNotifs.length === 1 &&
        ineligStuNotifs.length === 0
    );

    // Eligible filtering check: eligibleOnly=true returns Drive A (eligible) and excludes Drive C (high CGPA) & Drive B (rejected)
    const stuEligList = await api('/api/v1/drives?eligibleOnly=true', {
      headers: { Authorization: `Bearer ${eligToken}` }
    });
    const eligListIds = (stuEligList.data?.data || []).map((d) => String(d._id));
    const ineligList = await api('/api/v1/drives?eligibleOnly=true', {
      headers: { Authorization: `Bearer ${ineligToken}` }
    });
    record(
      'Eligibility Filter',
      'eligibleOnly=true returns approved eligible drives and excludes ineligible/rejected drives',
      stuEligList.status === 200 &&
        eligListIds.includes(String(driveAId)) &&
        !eligListIds.includes(String(driveBId)) &&
        !eligListIds.includes(String(driveCId)) &&
        (ineligList.data?.data || []).length === 0
    );

    // Recruiter resubmits rejected Drive B -> becomes pending again & clears rejectionReason
    const resubmitB = await api(`/api/v1/drives/${driveBId}/submit`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` }
    });
    record(
      'Drive Resubmit',
      'Verified recruiter can resubmit a rejected drive for TPO re-review',
      resubmitB.status === 200 &&
        resubmitB.data?.data?.approvalStatus === 'pending' &&
        resubmitB.data?.data?.rejectionReason === ''
    );

    // Recruiter 1 cannot submit Recruiter 2's drive; company unverified check on submit
    const foreignDrive = await PlacementDrive.create({
      company: comp2._id,
      jobTitle: 'Beta Role',
      jobDescription: 'Beta desc',
      eligibleDepartments: ['Computer Science & Engineering'],
      package: '9 LPA',
      jobLocation: 'Pune',
      applicationDeadline: deadline,
      status: 'draft',
      approvalStatus: 'pending',
      createdBy: recruiter2._id
    });
    const foreignSubmit = await api(`/api/v1/drives/${foreignDrive._id}/submit`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` }
    });
    await Company.findByIdAndUpdate(company1Id, { verificationStatus: 'pending' });
    const unverifiedSubmit = await api(`/api/v1/drives/${driveBId}/submit`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` }
    });
    await Company.findByIdAndUpdate(company1Id, { verificationStatus: 'verified' });
    record(
      'Drive Security',
      'Drive submission enforces ownership and company verification',
      foreignSubmit.status === 403 && unverifiedSubmit.status === 403
    );

    // ---------------------------------------------------------
    // 4. Application Workflow: Applied -> Under Review -> Shortlisted -> Selected / Rejected
    // ---------------------------------------------------------
    const apply1 = await api(`/api/v1/applications/${driveAId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eligToken}` },
      body: JSON.stringify({ remarks: 'Excited to apply' })
    });
    const app1Id = apply1.data?.data?._id;
    const dupApply1 = await api(`/api/v1/applications/${driveAId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eligToken}` },
      body: JSON.stringify({})
    });
    const apply2 = await api(`/api/v1/applications/${driveAId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${elig2Token}` },
      body: JSON.stringify({})
    });
    const app2Id = apply2.data?.data?._id;
    const recAppNotifs = await Notification.find({
      recipient: recruiter1._id,
      type: 'application_submitted',
      relatedEntity: app1Id
    });
    record(
      'Applications',
      'Student applies cleanly, duplicate blocked (409), and recruiter notified',
      apply1.status === 201 &&
        apply1.data?.data?.applicationStatus === 'applied' &&
        dupApply1.status === 409 &&
        apply2.status === 201 &&
        recAppNotifs.length === 1
    );

    // Student & foreign recruiter blocked from changing status
    const stuStatusAttempt = await api(`/api/v1/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${eligToken}` },
      body: JSON.stringify({ status: 'selected' })
    });
    const rec2StatusAttempt = await api(`/api/v1/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec2Token}` },
      body: JSON.stringify({ status: 'under_review' })
    });
    // Invalid skip transition applied -> selected rejected
    const invalidSkip = await api(`/api/v1/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'selected' })
    });
    record(
      'Application Security',
      'Students and foreign recruiters blocked from status updates; invalid transitions rejected',
      stuStatusAttempt.status === 403 && rec2StatusAttempt.status === 403 && invalidSkip.status === 400
    );

    // Valid pipeline: applied -> under_review -> shortlisted -> selected (app1), under_review -> rejected (app2)
    const stUnderReview = await api(`/api/v1/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'under_review', remarks: 'Resume under technical panel review.' })
    });
    const stShortlist = await api(`/api/v1/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'shortlisted', remarks: 'Invited to technical interview.' })
    });
    const stSelected = await api(`/api/v1/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'selected', remarks: 'Offer extended!' })
    });
    const terminalReverse = await api(`/api/v1/applications/${app1Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'under_review' })
    });

    await api(`/api/v1/applications/${app2Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'under_review' })
    });
    const stRejected = await api(`/api/v1/applications/${app2Id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` },
      body: JSON.stringify({ status: 'rejected', remarks: 'Position filled.' })
    });

    const stu1StatusNotifs = await Notification.find({
      recipient: eligibleStudent._id,
      type: 'application_status_updated',
      relatedEntity: app1Id
    });
    record(
      'Application Workflow',
      '5-status workflow (applied -> under_review -> shortlisted -> selected/rejected) works & notifies students',
      stUnderReview.status === 200 &&
        stShortlist.status === 200 &&
        stSelected.status === 200 &&
        terminalReverse.status === 400 &&
        stRejected.status === 200 &&
        stu1StatusNotifs.length === 3
    );

    // ---------------------------------------------------------
    // 5. Notification APIs: List, Unread Count, Ownership, Read, Read-All, Dedupe
    // ---------------------------------------------------------
    const listStuNotifs = await api('/api/v1/notifications?page=1&limit=10', {
      headers: { Authorization: `Bearer ${eligibleStudent._id ? eligToken : ''}` }
    });
    const unreadRes = await api('/api/v1/notifications/unread-count', {
      headers: { Authorization: `Bearer ${eligToken}` }
    });
    const firstStuNotifId = listStuNotifs.data?.data?.[0]?._id;
    const totalStuUnread = unreadRes.data?.data?.unreadCount;

    // Another user cannot mark eligibleStudent's notification as read
    const crossUserRead = await api(`/api/v1/notifications/${firstStuNotifId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rec1Token}` }
    });

    const markOne = await api(`/api/v1/notifications/${firstStuNotifId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${eligToken}` }
    });
    const unreadAfterOne = await api('/api/v1/notifications/unread-count', {
      headers: { Authorization: `Bearer ${eligToken}` }
    });

    const markAll = await api('/api/v1/notifications/read-all', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${eligToken}` }
    });
    const unreadAfterAll = await api('/api/v1/notifications/unread-count', {
      headers: { Authorization: `Bearer ${eligToken}` }
    });

    // Direct duplicate notification prevention check
    const dupKey = `retry_test:${eligibleStudent._id}`;
    const n1 = await createNotification({
      recipient: eligibleStudent._id,
      type: 'application_status_updated',
      title: 'Retry Guard Test',
      message: 'Should appear only once while unread.',
      dedupeKey: dupKey
    });
    const n2 = await createNotification({
      recipient: eligibleStudent._id,
      type: 'application_status_updated',
      title: 'Retry Guard Test',
      message: 'Should appear only once while unread.',
      dedupeKey: dupKey
    });

    record(
      'Notification APIs',
      'List, unread-count, cross-user 403 guard, mark-one, mark-all, and duplicate guard work accurately',
      listStuNotifs.status === 200 &&
        listStuNotifs.data?.pagination?.total === 5 &&
        totalStuUnread === 5 &&
        crossUserRead.status === 403 &&
        markOne.status === 200 &&
        markOne.data?.data?.isRead === true &&
        unreadAfterOne.data?.data?.unreadCount === 4 &&
        markAll.status === 200 &&
        unreadAfterAll.data?.data?.unreadCount === 0 &&
        String(n1?._id) === String(n2?._id)
    );

    console.log('\n================================================================');
    const total = results.length;
    const passed = results.filter((r) => r.passed).length;
    console.log(`PHASE 18 WORKFLOW TEST SUITE: ${passed} / ${total} CHECKS PASSED`);
    console.log('================================================================\n');

    if (passed !== total) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('❌ Test suite error:', err);
    process.exitCode = 1;
  } finally {
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
    process.exit(process.exitCode || 0);
  }
}

runPhase18Tests();
