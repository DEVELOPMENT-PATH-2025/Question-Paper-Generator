import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import { logger } from '../utils/logger';

// Extend Request interface to include user information
export interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: 'super_admin' | 'admin' | 'faculty';
    permissions: string[];
  };
}

/**
 * Middleware to authenticate JWT tokens
 */
export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'Access token is required'
      });
      return;
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
      userId: string;
      email: string;
      role: string;
      permissions: string[];
    };

    // Check if user still exists and is active
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
      return;
    }

    // Attach user information to request
    (req as AuthenticatedRequest).user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role as 'super_admin' | 'admin' | 'faculty',
      permissions: decoded.permissions
    };

    next();
  } catch (error: any) {
    logger.error('Token authentication error:', error);

    if (error.name === 'TokenExpiredError') {
      res.status(401).json({
        success: false,
        message: 'Token has expired'
      });
      return;
    }

    if (error.name === 'JsonWebTokenError') {
      res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
      return;
    }

    res.status(401).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

/**
 * Middleware to authorize users based on roles
 */
export const authorizeRoles = (...allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    if (!allowedRoles.includes(authenticatedReq.user.role)) {
      res.status(403).json({
        success: false,
        message: 'Access denied: Insufficient permissions'
      });
      return;
    }

    next();
  };
};

/**
 * Middleware to authorize users based on permissions
 */
export const authorizePermissions = (...requiredPermissions: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    const userPermissions = authenticatedReq.user.permissions;
    const hasPermission = requiredPermissions.some(permission => 
      userPermissions.includes(permission)
    );

    if (!hasPermission) {
      res.status(403).json({
        success: false,
        message: 'Access denied: Required permissions not found'
      });
      return;
    }

    next();
  };
};

/**
 * Middleware to check if user can access their own resources or has admin privileges
 */
export const authorizeResourceOwner = (resourceUserIdField: string = 'userId') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authenticatedReq = req as AuthenticatedRequest;

    if (!authenticatedReq.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
    const currentUserId = authenticatedReq.user.userId;
    const userRole = authenticatedReq.user.role;

    // Super admins and admins can access any resource
    if (userRole === 'super_admin' || userRole === 'admin') {
      next();
      return;
    }

    // Users can only access their own resources
    if (resourceUserId && resourceUserId !== currentUserId) {
      res.status(403).json({
        success: false,
        message: 'Access denied: Cannot access other users\' resources'
      });
      return;
    }

    next();
  };
};

/**
 * Middleware for optional authentication (doesn't fail if no token)
 */
export const optionalAuthentication = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as {
        userId: string;
        email: string;
        role: string;
        permissions: string[];
      };

      const user = await User.findById(decoded.userId);
      if (user && user.isActive) {
        (req as AuthenticatedRequest).user = {
          userId: decoded.userId,
          email: decoded.email,
          role: decoded.role as 'super_admin' | 'admin' | 'faculty',
          permissions: decoded.permissions
        };
      }
    }

    next();
  } catch (error) {
    // Ignore authentication errors for optional authentication
    next();
  }
};

/**
 * Middleware to check if user is faculty member
 */
export const requireFaculty = authorizeRoles('faculty', 'admin', 'super_admin');

/**
 * Middleware to check if user is admin or higher
 */
export const requireAdmin = authorizeRoles('admin', 'super_admin');

/**
 * Middleware to check if user is super admin
 */
export const requireSuperAdmin = authorizeRoles('super_admin');

/**
 * Helper function to check if user has specific permission
 */
export const hasPermission = (user: AuthenticatedRequest['user'], permission: string): boolean => {
  return user.permissions.includes(permission) || user.role === 'super_admin';
};

/**
 * Helper function to check if user can approve question papers
 */
export const canApproveQuestionPapers = (user: AuthenticatedRequest['user']): boolean => {
  return hasPermission(user, 'approve_question_paper');
};

/**
 * Helper function to check if user can manage other users
 */
export const canManageUsers = (user: AuthenticatedRequest['user']): boolean => {
  return hasPermission(user, 'manage_users');
};

/**
 * Helper function to check if user can view analytics
 */
export const canViewAnalytics = (user: AuthenticatedRequest['user']): boolean => {
  return hasPermission(user, 'view_analytics');
};

export default {
  authenticateToken,
  authorizeRoles,
  authorizePermissions,
  authorizeResourceOwner,
  optionalAuthentication,
  requireFaculty,
  requireAdmin,
  requireSuperAdmin,
  hasPermission,
  canApproveQuestionPapers,
  canManageUsers,
  canViewAnalytics
};