import { Request, Response, NextFunction, RequestHandler } from 'express';
import { RoleName } from '@kkbets/api-interfaces';
import { User } from '../models/User';

export const requireRole = (allowedRoles: RoleName[]): RequestHandler => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?._id) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      const user = await User.findById(req.user._id);
      if (!user) {
        return res.status(401).json({ error: 'User not found' });
      }
      const effectiveRole = user.roleName || (user.admin ? RoleName.ADMIN : RoleName.USER);
      if (!allowedRoles.includes(effectiveRole) && !(user.admin && allowedRoles.includes(RoleName.ADMIN))) {
        return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
      }
      next();
    } catch (error) {
      return res.status(500).json({ error: 'Authorization check failed' });
    }
  };
};

export const checkAdminPermissions: RequestHandler = requireRole([RoleName.ADMIN, RoleName.SUPER_ADMIN]);
export const checkModeratorPermissions: RequestHandler = requireRole([
  RoleName.MODERATOR,
  RoleName.ADMIN,
  RoleName.SUPER_ADMIN
]);
