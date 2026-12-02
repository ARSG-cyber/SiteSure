import { ZodError } from 'zod';
import { AppError } from './AppError.js';
import { errorResponse } from '../response/apiResponse.js';

export function notFoundHandler(req, res) {
  return errorResponse(res, `Route ${req.method} ${req.originalUrl} not found`, 404);
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const formatted = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return errorResponse(res, 'Validation failed', 400, formatted);
  }

  if (err instanceof AppError) {
    return errorResponse(res, err.message, err.statusCode, err.errors);
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return errorResponse(res, 'Uploaded file exceeds the maximum allowed size', 400);
  }

  if (err.code === '23505') {
    return errorResponse(res, 'A record with this unique value already exists', 409);
  }

  if (err.code === '23503') {
    return errorResponse(res, 'Referenced record does not exist', 400);
  }

  if (err.code === '22P02') {
    return errorResponse(res, 'Invalid identifier or input format', 400);
  }

  console.error('Unhandled error:', err);
  return errorResponse(res, 'An unexpected internal error occurred', 500);
}
