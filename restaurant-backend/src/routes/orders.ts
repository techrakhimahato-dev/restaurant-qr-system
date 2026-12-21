import { Router } from "express";
import {
  getOrder,
  getOrders,
  getDailySalesReport,
  patchOrderApproval,
  patchOrderStatus,
  patchOrderPaymentStatus,
  postOrder,
} from "../controllers/orders.ts";
import { requireStaffKey } from "../middleware/staffAuth.ts";

const ordersRouter = Router();
ordersRouter.post("/", postOrder);
ordersRouter.get("/", requireStaffKey, getOrders);
ordersRouter.get("/reports/daily", requireStaffKey, getDailySalesReport);
ordersRouter.get("/:orderId", getOrder);
ordersRouter.patch("/:orderId/status", requireStaffKey, patchOrderStatus);
ordersRouter.patch("/:orderId/payment-status", requireStaffKey, patchOrderPaymentStatus);
ordersRouter.patch("/:orderId/approval", requireStaffKey, patchOrderApproval);

export default ordersRouter;
