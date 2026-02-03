import { Router } from 'express';
import { authRouter } from './auth/index.js';
import { clientsRouter } from './clients/index.js';
import { documentsRouter } from './documents/index.js';
import { tasksRouter } from './tasks/index.js';
import { timeRouter } from './time/index.js';
import { billingRouter } from './billing/index.js';
import { workflowRouter } from './workflow/index.js';
import { analyticsRouter } from './analytics/index.js';
import { notFoundHandler } from '../middleware/error.js';

export const router: Router = Router();

router.use('/auth', authRouter);
router.use('/clients', clientsRouter);
router.use('/documents', documentsRouter);
router.use('/tasks', tasksRouter);
router.use('/time', timeRouter);
router.use('/billing', billingRouter);
router.use('/workflow', workflowRouter);
router.use('/analytics', analyticsRouter);

router.use(notFoundHandler);
