import type { RequestHandler } from "express";
import { HttpError } from "../lib/errors.ts";
import { createStaffSocketToken } from "../lib/staffSocketToken.ts";

export const getStaffSocketToken: RequestHandler = (_request, response) => {
  const secret = process.env.STAFF_API_KEY;
  if (!secret || secret.length < 32) {
    throw new HttpError(503, "Staff API is disabled until a 32-character STAFF_API_KEY is configured");
  }
  response.json({ token: createStaffSocketToken(secret) });
};
