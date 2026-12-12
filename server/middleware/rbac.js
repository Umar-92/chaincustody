/**
 * Enforces Role-Based Access Control (RBAC) for Express routes.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: Role '${req.user.role}' cannot access this resource. Required role(s): ${allowedRoles.join(', ')}.`,
      });
    }

    return next();
  };
}
