import { Router } from "express";
import {
  getOrder,
  getOrders,
  patchOrderApproval,
  patchOrderStatus,
  postOrder,
  postOrderConfirmation,
} from "../controllers/orders.ts";
import { requireStaffKey } from "../middleware/staffAuth.ts";

const ordersRouter = Router();
ordersRouter.post("/", postOrder);
ordersRouter.get("/", requireStaffKey, getOrders);
ordersRouter.get("/:orderId", getOrder);
ordersRouter.patch("/:orderId/status", requireStaffKey, patchOrderStatus);
ordersRouter.patch("/:orderId/approval", requireStaffKey, patchOrderApproval);
ordersRouter.post("/:orderId/confirm", postOrderConfirmation);

export default ordersRouter;
