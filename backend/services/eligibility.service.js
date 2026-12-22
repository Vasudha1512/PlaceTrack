/**
 * Eligibility Evaluation Service for PlaceTrack
 * 
 * Reusable backend service that calculates whether a student satisfies
 * all academic, skill, and schedule constraints for a specific placement drive.
 * 
 * All checks are strictly evaluated on the backend. Client-provided eligibility
 * indicators are never trusted.
 */

/**
 * Evaluates a student against a placement drive's eligibility criteria.
 * 
 * @param {Object} student - Populated student user document (or user object with studentProfile)
 * @param {Object} drive - Placement drive document
 * @returns {Object} { eligible: boolean, reasons: string[], matchedSkills: string[], missingSkills: string[] }
 */
export const evaluateEligibility = (student, drive) => {
  const reasons = [];
  const matchedSkills = [];
  const missingSkills = [];

  const studentProfile = student?.studentProfile || {};

  // 1. Placement Drive Active & TPO Approval Status
  if (!drive || drive.status !== 'active') {
    reasons.push(
      `Placement drive is not active (current status: ${drive?.status || 'unknown'}).`
    );
  }

  if (drive && drive.approvalStatus !== 'approved') {
    reasons.push(
      `Placement drive has not been approved by the TPO (approval status: ${drive.approvalStatus || 'pending'}).`
    );
  }

  // 2. Application Deadline Check
  if (drive?.applicationDeadline) {
    const deadline = new Date(drive.applicationDeadline);
    const now = new Date();
    if (deadline < now) {
      reasons.push(
        `Application deadline for this placement drive has passed (${deadline.toISOString()}).`
      );
    }
  }

  // 3. Department Eligibility Check
  if (Array.isArray(drive?.eligibleDepartments) && drive.eligibleDepartments.length > 0) {
    const studentDept = studentProfile.department;
    if (!studentDept || !drive.eligibleDepartments.includes(studentDept)) {
      reasons.push(
        `Department '${studentDept || 'Not specified'}' is not included in eligible departments for this drive.`
      );
    }
  }

  // 4. Minimum CGPA Criterion
  const minCGPA = typeof drive?.minimumCGPA === 'number' ? drive.minimumCGPA : 0;
  const studentCGPA = typeof studentProfile.CGPA === 'number' ? studentProfile.CGPA : 0;
  if (studentCGPA < minCGPA) {
    reasons.push(
      `Student CGPA (${studentCGPA.toFixed(2)}) is below the minimum required CGPA of ${minCGPA.toFixed(2)}.`
    );
  }

  // 5. Maximum Backlogs Criterion
  const maxBacklogs = typeof drive?.maximumBacklogs === 'number' ? drive.maximumBacklogs : 0;
  const studentBacklogs = typeof studentProfile.backlogs === 'number' ? studentProfile.backlogs : 0;
  if (studentBacklogs > maxBacklogs) {
    reasons.push(
      `Student active backlogs (${studentBacklogs}) exceed the maximum allowable limit of ${maxBacklogs}.`
    );
  }

  // 6. Required Skills Matching (Case-insensitive)
  const studentSkillsList = Array.isArray(studentProfile.skills) ? studentProfile.skills : [];
  const studentSkillSet = new Set(
    studentSkillsList
      .filter((s) => typeof s === 'string' && s.trim())
      .map((s) => s.trim().toLowerCase())
  );

  if (Array.isArray(drive?.requiredSkills) && drive.requiredSkills.length > 0) {
    for (const reqSkill of drive.requiredSkills) {
      if (!reqSkill || typeof reqSkill !== 'string') continue;
      const cleanReq = reqSkill.trim();
      if (!cleanReq) continue;

      if (studentSkillSet.has(cleanReq.toLowerCase())) {
        matchedSkills.push(cleanReq);
      } else {
        missingSkills.push(cleanReq);
      }
    }

    if (missingSkills.length > 0) {
      reasons.push(`Missing required skills: ${missingSkills.join(', ')}.`);
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    matchedSkills,
    missingSkills
  };
};

export default { evaluateEligibility };
