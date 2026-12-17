import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { requireAuth, requireSuperAdmin } from '../middlewares/auth';

const router = Router();
const controller = new AuthController();

router.post('/register', controller.register);
router.post('/login', controller.login);
router.get('/me', requireAuth, controller.me);
router.post('/forgot-password/question', controller.forgotPasswordQuestion);
router.post('/forgot-password/reset', controller.forgotPasswordReset);
router.post('/change-password', requireAuth, controller.changePassword);
router.post('/admin-reset-password', requireAuth, requireSuperAdmin, controller.adminResetPassword);

export const authRoutes = router;
