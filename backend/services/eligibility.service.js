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
/**
 * Normalizes a skill string for deterministic case-insensitive and whitespace-normalized matching.
 * Preserves exact token identity so partial substrings (e.g., "Java" vs "JavaScript") do not collide.
 *
 * @param {string} skill
 * @returns {string}
 */
export const normalizeSkill = (skill) => {
  if (typeof skill !== 'string') return '';
  return skill.trim().replace(/\s+/g, ' ').toLowerCase();
};

/**
 * Evaluates a student against a placement drive's eligibility criteria.
 * Skill rule: when a drive specifies requiredSkills, matching ANY ONE skill satisfies the criterion.
 * Deadline / closed-drive availability is evaluated alongside academic criteria so callers can distinguish
 * academic/skill eligibility (criteriaEligible) from submission availability (isDeadlinePassed / applicationClosed).
 *
 * @param {Object} student - Populated student user document (or user object with studentProfile)
 * @param {Object} drive - Placement drive document
 * @returns {Object} Evaluation breakdown
 */
export const evaluateEligibility = (student, drive) => {
  const availabilityReasons = [];
  const criteriaReasons = [];
  const matchedSkills = [];
  const missingSkills = [];

  const studentProfile = student?.studentProfile || {};

  // 1. Placement Drive Active & TPO Approval Status
  const isInactiveStatus = !drive || drive.status !== 'active';
  if (isInactiveStatus) {
    availabilityReasons.push(
      `Placement drive is not active (current status: ${drive?.status || 'unknown'}).`
    );
  }

  const isUnapproved = Boolean(drive && drive.approvalStatus !== 'approved');
  if (isUnapproved) {
    availabilityReasons.push(
      `Placement drive has not been approved by the TPO (approval status: ${drive.approvalStatus || 'pending'}).`
    );
  }

  // 2. Application Deadline Check (kept separate from academic/skill eligibility)
  let isDeadlinePassed = false;
  if (drive?.applicationDeadline) {
    const deadline = new Date(drive.applicationDeadline);
    const now = new Date();
    if (deadline < now) {
      isDeadlinePassed = true;
      availabilityReasons.push(
        `Application closed: deadline passed (${deadline.toISOString()}).`
      );
    }
  }

  // 3. Department Eligibility Check
  if (Array.isArray(drive?.eligibleDepartments) && drive.eligibleDepartments.length > 0) {
    const studentDept = studentProfile.department;
    if (!studentDept || !drive.eligibleDepartments.includes(studentDept)) {
      criteriaReasons.push(
        `Department '${studentDept || 'Not specified'}' is not included in eligible departments for this drive.`
      );
    }
  }

  // 4. Minimum CGPA Criterion
  const minCGPA = typeof drive?.minimumCGPA === 'number' ? drive.minimumCGPA : 0;
  const studentCGPA = typeof studentProfile.CGPA === 'number' ? studentProfile.CGPA : 0;
  if (studentCGPA < minCGPA) {
    criteriaReasons.push(
      `Student CGPA (${studentCGPA.toFixed(2)}) is below the minimum required CGPA of ${minCGPA.toFixed(2)}.`
    );
  }

  // 5. Maximum Backlogs Criterion
  const maxBacklogs = typeof drive?.maximumBacklogs === 'number' ? drive.maximumBacklogs : 0;
  const studentBacklogs = typeof studentProfile.backlogs === 'number' ? studentProfile.backlogs : 0;
  if (studentBacklogs > maxBacklogs) {
    criteriaReasons.push(
      `Student active backlogs (${studentBacklogs}) exceed the maximum allowable limit of ${maxBacklogs}.`
    );
  }

  // 6. Required Skills Matching (Case-insensitive, whitespace-normalized, ANY ONE match satisfies criterion)
  const studentSkillsList = Array.isArray(studentProfile.skills) ? studentProfile.skills : [];
  const studentSkillSet = new Set(
    studentSkillsList.map(normalizeSkill).filter(Boolean)
  );

  if (Array.isArray(drive?.requiredSkills) && drive.requiredSkills.length > 0) {
    const seenRequired = new Set();
    const cleanedRequiredLabels = [];

    for (const reqSkill of drive.requiredSkills) {
      if (!reqSkill || typeof reqSkill !== 'string') continue;
      const cleanLabel = reqSkill.trim().replace(/\s+/g, ' ');
      const normalizedReq = cleanLabel.toLowerCase();
      if (!normalizedReq || seenRequired.has(normalizedReq)) continue;
      seenRequired.add(normalizedReq);
      cleanedRequiredLabels.push(cleanLabel);

      if (studentSkillSet.has(normalizedReq)) {
        matchedSkills.push(cleanLabel);
      } else {
        missingSkills.push(cleanLabel);
      }
    }

    if (cleanedRequiredLabels.length > 0 && matchedSkills.length === 0) {
      criteriaReasons.push(
        `Requires at least one matching skill from: ${cleanedRequiredLabels.join(', ')}.`
      );
    }
  }

  const criteriaEligible = criteriaReasons.length === 0;
  const reasons = [...availabilityReasons, ...criteriaReasons];

  return {
    eligible: reasons.length === 0,
    criteriaEligible,
    criteriaReasons,
    isDeadlinePassed,
    applicationClosed: isDeadlinePassed || isInactiveStatus || isUnapproved,
    reasons,
    matchedSkills,
    missingSkills
  };
};

export default { evaluateEligibility, normalizeSkill };
