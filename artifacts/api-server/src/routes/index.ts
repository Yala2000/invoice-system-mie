import { Router, type IRouter } from "express";
import healthRouter from "./health";
import clientsRouter from "./clients";
import articlesRouter from "./articles";
import invoicesRouter from "./invoices";
import exportsRouter from "./exports";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/clients", clientsRouter);
router.use("/articles", articlesRouter);
router.use("/invoices", invoicesRouter);
router.use("/exports", exportsRouter);
router.use("/dashboard", dashboardRouter);

export default router;
