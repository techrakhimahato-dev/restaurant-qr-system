import { Router } from "express";
import { createMenuItem, getCategories, getMenu, getMenuItems } from "../controllers/menu.ts";
import { requireStaffKey } from "../middleware/staffAuth.ts";

const menuRouter = Router();
menuRouter.get("/menu", getMenu);
menuRouter.get("/categories", getCategories);
menuRouter.post("/menu", requireStaffKey, createMenuItem);
menuRouter.get("/staff/menu", requireStaffKey, getMenuItems);
export default menuRouter;
