#!/usr/bin/env node
/* Generate a license key matching backend-main.gs verifyLicense_().
   Usage: LICENSE_SECRET=... node tools/generate-license.js 2027-12-31
   Keep LICENSE_SECRET private; set the same value in Apps Script Properties. */
const crypto = require("crypto");

const expires = process.argv[2];
const secret = process.env.LICENSE_SECRET;
if (!secret || !/^\d{4}-\d{2}-\d{2}$/.test(expires || "")) {
  console.error("Usage: LICENSE_SECRET=... node tools/generate-license.js YYYY-MM-DD");
  process.exit(1);
}
const digest = crypto.createHmac("sha256", secret)
  .update("tamween-license|" + expires)
  .digest("hex")
  .slice(0, 24)
  .toUpperCase();
const grouped = digest.match(/.{1,4}/g).join("-");
console.log(`TAM-${expires.replace(/-/g, "")}-${grouped}`);
