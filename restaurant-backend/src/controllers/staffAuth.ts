import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { RequestHandler } from "express";
import { StaffAccount } from "../models/StaffAccount.ts";
import { HttpError } from "../lib/errors.ts";
import { getCurrentTenant } from "../tenancy/context.ts";

const scrypt = promisify(scryptCallback);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64) as Buffer;
  return `${salt}:${key.toString("hex")}`;
}
async function passwordMatches(password: string, hash: string) {
  const [salt, expected] = hash.split(":");
  if (!salt || !expected) return false;
  const actual = await scrypt(password, salt, 64) as Buffer;
  const expectedBytes = Buffer.from(expected, "hex");
  return actual.length === expectedBytes.length && timingSafeEqual(actual, expectedBytes);
}
function publicAccount(account: { _id: unknown; email: string; name: string; role: string; status: string }) {
  const tenant = getCurrentTenant();
  return { id: String(account._id), email: account.email, name: account.name, role: account.role, status: account.status, restaurantSlug: tenant?.slug, restaurantName: tenant?.name, restaurantLogoUrl: tenant?.logoUrl ?? "", restaurantTheme: tenant?.theme ?? "himalayan" };
}
async function applyBootstrapAdmin() {
  const adminEmail = (getCurrentTenant()?.adminEmail || process.env.STAFF_ADMIN_EMAIL)?.trim().toLowerCase();
  if (!adminEmail || !emailPattern.test(adminEmail)) return;
  await StaffAccount.updateOne({ email: adminEmail }, { $set: { role: "admin", status: "approved" }, $setOnInsert: { email: adminEmail, name: adminEmail.split("@")[0] } }, { upsert: true });
}

export const registerStaff: RequestHandler = async (request, response) => {
  const { name, email, password } = request.body ?? {};
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80 || typeof email !== "string" || !emailPattern.test(email) || typeof password !== "string" || password.length < 10 || password.length > 200) throw new HttpError(400, "Enter a name, valid email, and password with at least 10 characters");
  const normalizedEmail = email.trim().toLowerCase();
  await applyBootstrapAdmin();
  const existing = await StaffAccount.findOne({ email: normalizedEmail });
  if (existing) throw new HttpError(409, "An account already exists for this email");
  const account = await StaffAccount.create({ email: normalizedEmail, name: name.trim(), passwordHash: await hashPassword(password), role: "staff", status: "pending" });
  response.status(201).json({ account: publicAccount(account), message: "Request submitted. An admin must approve your account before you can sign in." });
};

export const loginStaff: RequestHandler = async (request, response) => {
  const { email, password } = request.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") throw new HttpError(400, "Enter your email and password");
  await applyBootstrapAdmin();
  const account = await StaffAccount.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
  if (!account?.passwordHash || !(await passwordMatches(password, account.passwordHash))) throw new HttpError(401, "Email or password is incorrect");
  if (account.status !== "approved") throw new HttpError(403, `This account is ${account.status}. Contact the restaurant admin.`);
  response.json({ account: publicAccount(account) });
};

export const googleStaffLogin: RequestHandler = async (request, response) => {
  const { idToken } = request.body ?? {};
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (typeof idToken !== "string" || !clientId) throw new HttpError(503, "Google sign-in is not configured");
  const verification = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!verification.ok) throw new HttpError(401, "Google sign-in could not be verified");
  const claims = await verification.json() as { aud?: string; sub?: string; email?: string; email_verified?: string; name?: string };
  if (claims.aud !== clientId || claims.email_verified !== "true" || !claims.sub || !claims.email || !emailPattern.test(claims.email)) throw new HttpError(401, "Google account verification failed");
  await applyBootstrapAdmin();
  let account = await StaffAccount.findOne({ $or: [{ email: claims.email.toLowerCase() }, { googleSub: claims.sub }] });
  if (!account) account = await StaffAccount.create({ email: claims.email.toLowerCase(), name: claims.name?.trim() || claims.email.split("@")[0], googleSub: claims.sub, role: "staff", status: "pending" });
  else if (!account.googleSub) { account.googleSub = claims.sub; await account.save(); }
  if (account.status !== "approved") throw new HttpError(403, `This account is ${account.status}. Contact the restaurant admin.`);
  response.json({ account: publicAccount(account) });
};

export const listPendingStaff: RequestHandler = async (_request, response) => {
  await applyBootstrapAdmin();
  const accounts = await StaffAccount.find({ status: "pending" }).sort({ createdAt: 1 }).select("email name role status createdAt").lean();
  response.json({ accounts });
};
export const listApprovedStaff: RequestHandler = async (_request, response) => {
  const accounts = await StaffAccount.find({ status: "approved", role: "staff" }).sort({ name: 1 }).select("email name role status createdAt").lean();
  response.json({ accounts });
};
export const listRevokedStaff: RequestHandler = async (_request, response) => {
  const accounts = await StaffAccount.find({ status: "revoked", role: "staff" }).sort({ name: 1 }).select("email name role status createdAt").lean();
  response.json({ accounts });
};
export const getStaffSessionAccount: RequestHandler = async (request, response) => {
  const account = await StaffAccount.findOne({ _id: request.params.accountId, status: "approved" }).select("email name role status").lean();
  if (!account) throw new HttpError(401, "Staff access is no longer active");
  response.json({ account: publicAccount(account) });
};
export const decideStaffAccount: RequestHandler = async (request, response) => {
  const status = request.body?.status;
  if (status !== "approved" && status !== "rejected" && status !== "revoked") throw new HttpError(400, "Choose approved, rejected, or revoked");
  const account = await StaffAccount.findById(request.params.accountId);
  if (!account) throw new HttpError(404, "Staff account was not found");
  if (account.role === "admin") throw new HttpError(403, "The bootstrap admin is managed through STAFF_ADMIN_EMAIL");
  if (status === "revoked" && account.status !== "approved") throw new HttpError(409, "Only active staff accounts can be revoked");
  if (status === "rejected" && account.status !== "pending") throw new HttpError(409, "Only pending staff requests can be declined");
  account.status = status;
  await account.save();
  response.json({ account: publicAccount(account) });
};
