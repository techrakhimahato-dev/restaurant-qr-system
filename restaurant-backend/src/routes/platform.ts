import { Router } from "express";
import { authenticatePlatformAdmin, decideRestaurantApplication, listRestaurantApplications, requestRestaurant } from "../controllers/platform.ts";
import { requirePlatformAdminKey } from "../middleware/platformAdmin.ts";

const router = Router();
router.post("/platform/applications", requestRestaurant);
router.post("/platform/auth/google", authenticatePlatformAdmin);
router.get("/platform/applications", requirePlatformAdminKey, listRestaurantApplications);
router.patch("/platform/applications/:applicationId", requirePlatformAdminKey, decideRestaurantApplication);
export default router;
