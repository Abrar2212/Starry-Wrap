import { Router } from 'express';
import { dashboardRouter } from './dashboard.js';
import { inventoryRouter } from './inventory.js';
export const apiRouter = Router();
apiRouter.get('/', (_req, res) => {
    res.json({ message: 'Starry Warp API is ready' });
});
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/inventory', inventoryRouter);
