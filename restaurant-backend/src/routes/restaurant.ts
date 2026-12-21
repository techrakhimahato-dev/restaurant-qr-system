import { Router } from "express";
import { getRestaurantProfile } from "../controllers/restaurant.ts";

const restaurantRouter = Router();
restaurantRouter.get("/restaurant", getRestaurantProfile);
export default restaurantRouter;
