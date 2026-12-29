export class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} [statusCode]
   * @param {string} [code]
   * @param {unknown} [details]
   */
  constructor(message, statusCode = 500, code = "INTERNAL_ERROR", details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  /**
   * @param {string} message
   * @param {unknown} [details]
   */
  constructor(message, details) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class AuthError extends AppError {
  /**
   * @param {string} [message]
   */
  constructor(message = "Authentication required. Please sign in and try again.") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  /**
   * @param {string} [message]
   * @param {string} [code]
   */
  constructor(message = "You do not have permission to perform this action.", code = "FORBIDDEN") {
    super(message, 403, code);
  }
}

export class NotFoundError extends AppError {
  /**
   * @param {string} [message]
   */
  constructor(message = "Resource not found.") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  /**
   * @param {string} [message]
   * @param {string} [code]
   */
  constructor(message = "Resource conflict.", code = "CONFLICT") {
    super(message, 409, code);
  }
}

export class RateLimitError extends AppError {
  /**
   * @param {string} [message]
   */
  constructor(message = "Too many requests. Please wait a moment and try again.") {
    super(message, 429, "RATE_LIMITED");
  }
}

export class ServiceUnavailableError extends AppError {
  /**
   * @param {string} [message]
   * @param {string} [code]
   */
  constructor(
    message = "External service is temporarily unavailable.",
    code = "SERVICE_UNAVAILABLE"
  ) {
    super(message, 503, code);
  }
}
