import { Router } from "express";
import { decideStaffAccount, getStaffSessionAccount, googleStaffLogin, listApprovedStaff, listPendingStaff, listRevokedStaff, loginStaff, registerStaff } from "../controllers/staffAuth.ts";
import { requireStaffKey } from "../middleware/staffAuth.ts";

const router = Router();
router.post("/signup", registerStaff);
router.post("/login", loginStaff);
router.post("/google", googleStaffLogin);
router.get("/pending", requireStaffKey, listPendingStaff);
router.get("/approved", requireStaffKey, listApprovedStaff);
router.get("/revoked", requireStaffKey, listRevokedStaff);
router.get("/session/:accountId", requireStaffKey, getStaffSessionAccount);
router.patch("/:accountId", requireStaffKey, decideStaffAccount);
export default router;
