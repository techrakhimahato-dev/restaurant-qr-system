import { HttpError } from "../lib/errors.ts";
const objectIdPattern = /^[a-f\d]{24}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateCreateMenuItem(body: unknown) {
  if (!isRecord(body)) {
    throw new HttpError(400, "Request body must be a JSON object");
  }

  const allowedKeys = new Set(["name", "price", "categoryId", "description"]);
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
  };
}
