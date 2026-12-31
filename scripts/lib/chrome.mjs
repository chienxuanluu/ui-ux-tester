// Tìm file chạy Chrome/Chromium trên máy. Dùng chung cho annotate.mjs và demo-measure.mjs.
import { existsSync } from 'node:fs';

export const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];

export const findChrome = (cands = CHROME_CANDIDATES) => cands.filter(Boolean).find((p) => existsSync(p)) ?? null;
export const NO_CHROME = 'không tìm thấy Chrome. Đặt biến CHROME_PATH tới file chạy Chrome/Chromium.';
