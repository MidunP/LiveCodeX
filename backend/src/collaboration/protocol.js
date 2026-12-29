export const MSG_SYNC = 0;
export const MSG_AWARENESS = 1;
export const MSG_CONTROL = 2;

export const WS_CLOSE_UNAUTHORIZED = 4401;
export const WS_CLOSE_FORBIDDEN = 4403;
export const WS_CLOSE_NOT_FOUND = 4404;

export const CODE_BUFFER_LANGUAGES = ["javascript", "python", "java", "cpp", "typescript"];

/**
 * Return the canonical Y.Text key for a programming language buffer.
 * @param {string} language
 */
export function getLanguageTextKey(language) {
  return `code:${language}`;
}
