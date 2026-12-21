import type { RequestHandler } from "express";
import { HttpError } from "../lib/errors.ts";
import { Category } from "../models/Category.ts";
import { MenuItem } from "../models/MenuItem.ts";
import { validateCreateMenuItem } from "../validation/menu.ts";

export const getMenu: RequestHandler = async (_request, response) => {
  const rows = await MenuItem.find({ isAvailable: true })
    .sort({ name: 1 })
    .populate("category", "name slug")
    .lean();

  response.json({
    items: rows.map((item) => ({
      id: item._id.toString(),
      name: item.name,
      description: item.description ?? "",
      imageUrl: item.imageUrl ?? "",
      price: item.price,
      category: item.category && typeof item.category === "object" ? { id: item.category._id.toString(), name: item.category.name, slug: item.category.slug } : item.category,
      isAvailable: item.isAvailable,
    })),
  });
};
export const getMenuItems: RequestHandler = async (_request, response) => {
  const rows = await MenuItem.find({})
    .sort({ name: 1 })
    .populate("category", "name slug")
    .lean();

  response.json({
    items: rows.map((item) => ({
      id: item._id.toString(),
      name: item.name,
      description: item.description ?? "",
      imageUrl: item.imageUrl ?? "",
      price: item.price,
      category: item.category && typeof item.category === "object" ? { id: item.category._id.toString(), name: item.category.name, slug: item.category.slug } : item.category,
      isAvailable: item.isAvailable,
    })),
  });
};
export const createMenuItem: RequestHandler = async (request, response) => {
  const input = validateCreateMenuItem(request.body);
  const category = await Category.findOne({
    _id: input.categoryId,
    isActive: true,
  });
  if (!category) {
    return response.status(400).json({ error: "Invalid categoryId" });
  }
  const item = await MenuItem.create({
    name: input.name,
    description: input.description,
    imageUrl: input.imageUrl,
    ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
    price: input.price,
    category: category._id,
  });
  response.status(201).json({
    item: {
      id: item._id.toString(),
      name: item.name,
      description: item.description ?? "",
      imageUrl: item.imageUrl ?? "",
      price: item.price,
      category: {
        id: category._id.toString(),
        name: category.name,
        slug: category.slug,
      },
      isAvailable: item.isAvailable,
    },
  });
};

export const updateMenuItem: RequestHandler = async (request, response) => {
  const input = validateCreateMenuItem(request.body);
  const category = await Category.findOne({ _id: input.categoryId, isActive: true });
  if (!category) throw new HttpError(400, "Invalid categoryId");
  const item = await MenuItem.findByIdAndUpdate(request.params.itemId, {
    $set: { name: input.name, description: input.description, imageUrl: input.imageUrl, price: input.price, category: category._id, ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}) },
  }, { new: true, runValidators: true });
  if (!item) throw new HttpError(404, "Menu item was not found");
  response.json({ item: { id: item._id.toString(), name: item.name, description: item.description ?? "", imageUrl: item.imageUrl ?? "", price: item.price, category: { id: category._id.toString(), name: category.name, slug: category.slug }, isAvailable: item.isAvailable } });
};

export const getCategories: RequestHandler = async (_request, response) => {
  const categories = await Category.find({ isActive: true })
    .sort({ name: 1 })
    .select("name slug description")
    .lean();
  response.json({
    categories: categories.map((category) => ({
      id: category._id.toString(),
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
    })),
  });
};

export const createCategory: RequestHandler = async (request, response) => {
  const name = request.body?.name;
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) throw new HttpError(400, "Category name must be between 2 and 80 characters");
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
  if (!slug) throw new HttpError(400, "Category name must include letters or numbers");
  if (await Category.exists({ slug })) throw new HttpError(409, "A menu category with that name already exists");
  const category = await Category.create({ name: name.trim(), slug, isActive: true });
  response.status(201).json({ category: { id: category._id.toString(), name: category.name, slug: category.slug } });
};
