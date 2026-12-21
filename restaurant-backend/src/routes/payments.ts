import { Router } from "express";
import { getPaymentOptions, postPaymentInitiation, postPaymentVerification } from "../controllers/payments.ts";

const paymentsRouter = Router();
paymentsRouter.get("/options", getPaymentOptions);
paymentsRouter.post("/:provider/initiate", postPaymentInitiation);
paymentsRouter.post("/:provider/verify", postPaymentVerification);

export default paymentsRouter;
