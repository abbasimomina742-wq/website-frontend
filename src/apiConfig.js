/**
 * Saa ra frontend isi base URL par backend (FastAPI) ko call karta hai.
 * `REACT_APP_API_URL` `.env.development` / `.env` me set karo (trailing slash nahi).
 * Har jagah `fetch(API_BASE_URL + '/path…')` isi host ko hit karta hai.
 */
export const API_BASE_URL = (
  process.env.REACT_APP_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
