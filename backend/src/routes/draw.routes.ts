import { Router } from 'express';
import { DrawController } from '../controllers/draw.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router();
const controller = new DrawController();

router.use(requireAuth);

// POST /api/draw - Executa o sorteio com o algoritmo de equilíbrio e Snake Draft
router.post('/', controller.draw);

export const drawRoutes = router;
