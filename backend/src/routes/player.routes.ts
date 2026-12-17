import { Router } from 'express';
import { PlayerController } from '../controllers/player.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router({ mergeParams: true });
const controller = new PlayerController();

router.use(requireAuth);

router.get('/', controller.getAll);
router.post('/monthly-reset', controller.monthlyReset);
router.get('/:id', controller.getById);
router.post('/', controller.create);
router.put('/:id', controller.update);
router.delete('/:id', controller.delete);
router.post('/:id/ratings', controller.addRating);

export const playerRoutes = router;
