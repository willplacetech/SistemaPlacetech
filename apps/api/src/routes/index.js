import { Router } from 'express';
import healthCheck from './health-check.js';
import integratedAiRouter from './integrated-ai.js';
import orcamentosAiRouter from './orcamentos-ai.js';
import backupRouter from './backup.js';

const router = Router();

export default () => {
    router.get('/health', healthCheck);
    router.use('/integrated-ai', integratedAiRouter);
    router.use('/orcamentos-ai', orcamentosAiRouter);
    router.use('/backup', backupRouter);

    return router;
};
