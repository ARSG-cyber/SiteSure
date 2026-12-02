import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { authService } from './auth.service.js';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    return successResponse(res, 'Organization and admin account registered successfully', result, 201);
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    return successResponse(res, 'Login successful', result);
  }),

  refresh: asyncHandler(async (req, res) => {
    const result = await authService.refresh(req.body);
    return successResponse(res, 'Token refreshed successfully', result);
  }),

  logout: asyncHandler(async (req, res) => {
    const result = await authService.logout(req.body || {});
    return successResponse(res, 'Logged out successfully', result);
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.body);
    return successResponse(res, result.message, result);
  }),

  resetPassword: asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.body);
    return successResponse(res, 'Password has been reset successfully', result);
  }),

  me: asyncHandler(async (req, res) => {
    const result = await authService.getCurrentUser(req.user.id);
    return successResponse(res, 'Authenticated user profile retrieved', result);
  }),

  updateMe: asyncHandler(async (req, res) => {
    const result = await authService.updateCurrentProfile(req.user.id, req.body);
    return successResponse(res, 'Profile updated successfully', result);
  }),
};
