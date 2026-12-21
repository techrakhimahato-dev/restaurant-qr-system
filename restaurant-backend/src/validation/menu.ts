import { HttpError } from "../lib/errors.ts";
const objectIdPattern = /^[a-f\d]{24}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateCreateMenuItem(body: unknown) {
  if (!isRecord(body)) {
    throw new HttpError(400, "Request body must be a JSON object");
  }

  const allowedKeys = new Set(["name", "price", "categoryId", "description", "imageUrl", "isAvailable"]);
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
    throw new HttpError(400, "Request body contains an unsupported field");
  }

  if (typeof body.name !== "string" || body.name.trim() === "") {
    throw new HttpError(400, "name must be a non-empty string");
  }

  if (
    typeof body.price !== "number" ||
    !Number.isFinite(body.price) ||
    body.price < 0
  ) {
    throw new HttpError(400, "price must be a finite, non-negative number");
  }
  if (body.imageUrl !== undefined && (typeof body.imageUrl !== "string" || body.imageUrl.length > 2048)) {
    throw new HttpError(400, "imageUrl must be a URL of at most 2048 characters");
  }
  let imageUrl = "";
  if (typeof body.imageUrl === "string" && body.imageUrl.trim()) {
    try {
      const parsed = new URL(body.imageUrl.trim());
      if (parsed.protocol !== "https:") throw new Error("HTTPS required");
      imageUrl = parsed.toString();
    } catch { throw new HttpError(400, "imageUrl must be a valid HTTPS image URL"); }
  }
  if (body.isAvailable !== undefined && typeof body.isAvailable !== "boolean") {
    throw new HttpError(400, "isAvailable must be a boolean");
  }
  if (
    typeof body.categoryId !== "string" ||
    !objectIdPattern.test(body.categoryId)
  ) {
    throw new HttpError(400, "categoryId must be a valid MongoDB ObjectId");
  }
  if (
    body.description !== undefined &&
    (typeof body.description !== "string" || body.description.length > 800)
  ) {
    throw new HttpError(
      400,
      "description must be a string of at most 800 characters",
    );
  }
  return {
    name: body.name.trim(),
    price: body.price,
    categoryId: body.categoryId,
    description:
      typeof body.description === "string"
        ? body.description.trim()
        : undefined,
    imageUrl,
    isAvailable: body.isAvailable,
  };
}
