import { Router } from 'express';
import { authRouter } from './auth.js';
import { dashboardRouter } from './dashboard.js';
import { inventoryRouter } from './inventory.js';
export const apiRouter = Router();
apiRouter.get('/', (_req, res) => {
    res.json({ message: 'Starry Wrap API is ready' });
});
apiRouter.use('/auth', authRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/inventory', inventoryRouter);
