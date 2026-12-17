import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router();
const controller = new UserController();

// Rota pública para servir imagem em tags <img> com cache imutável via ?v=avatarVersion
router.get('/:userId/avatar', controller.getAvatar);

router.put('/me/profile', requireAuth, controller.updateMyProfile);
router.get('/search', requireAuth, controller.searchUsers);

export const userRoutes = router;
