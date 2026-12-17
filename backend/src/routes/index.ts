import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { userRoutes } from './user.routes';
import { peladaRoutes } from './pelada.routes';
import { drawRoutes } from './draw.routes';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res
    .status(200)
    .json({ status: 'ok', service: 'Sorteador de Times Pro API', timestamp: new Date() });
});

// Agrupamento dos módulos
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/peladas', peladaRoutes);
router.use('/draw', drawRoutes);

export const appRouter = router;
