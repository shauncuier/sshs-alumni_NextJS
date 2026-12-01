/**
 * Sign-in messages shared by the server (lib/auth.ts) and the login page. No server
 * imports here: the login page is a client component.
 */

/** What authorize() throws for a wrong email/number or password (never says which). */
export const INVALID_LOGIN_MESSAGE = "Invalid email/mobile number or password. Please check and try again.";
