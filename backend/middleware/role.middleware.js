/**
 * Role-Based Access Control (RBAC) middleware
 * Evaluates access based strictly on the verified database record in req.user
 * Never trusts client-supplied headers or body parameters for role determination
 *
 * @param  {...string} allowedRoles - Permitted roles ('student', 'recruiter', 'admin')
 */
export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before role verification.',
        timestamp: new Date().toISOString()
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: User role '${req.user.role}' is not authorized to access this resource.`,
        timestamp: new Date().toISOString()
      });
    }

    next();
  };
};

export default authorize;
