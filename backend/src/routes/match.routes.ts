import { Router } from 'express';
import { MatchController } from '../controllers/match.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router({ mergeParams: true });
const controller = new MatchController();

router.use(requireAuth);

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/:matchId', controller.getById);
router.put('/:matchId', controller.update);
router.delete('/:matchId', controller.delete);

router.post('/:matchId/rsvp', controller.rsvp);
router.post('/:matchId/attendances', controller.adminSetAttendance);
router.post('/:matchId/draw', controller.draw);
router.put('/:matchId/attendances/:playerId/exempt', controller.toggleExempt);
router.post('/:matchId/payments/claim', controller.claimPayment);
router.put('/:matchId/attendances/:playerId/payment', controller.updatePaymentStatus);

export const matchRoutes = router;
