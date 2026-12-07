import { Router } from "express";
import { getStaffSocketToken } from "../controllers/staff.ts";
import { requireStaffKey } from "../middleware/staffAuth.ts";

const staffRouter = Router();
staffRouter.get("/socket-token", requireStaffKey, getStaffSocketToken);

export default staffRouter;
