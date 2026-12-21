import { Router } from "express";
import { createCategory, createMenuItem, getCategories, getMenu, getMenuItems, updateMenuItem } from "../controllers/menu.ts";
import { requireStaffKey } from "../middleware/staffAuth.ts";

const menuRouter = Router();
menuRouter.get("/menu", getMenu);
menuRouter.get("/categories", getCategories);
menuRouter.post("/categories", requireStaffKey, createCategory);
menuRouter.post("/menu", requireStaffKey, createMenuItem);
menuRouter.patch("/menu/:itemId", requireStaffKey, updateMenuItem);
menuRouter.get("/staff/menu", requireStaffKey, getMenuItems);
export default menuRouter;
