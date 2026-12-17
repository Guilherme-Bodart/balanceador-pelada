import { Router } from 'express';
import { PeladaController } from '../controllers/pelada.controller';
import { requireAuth } from '../middlewares/auth';
import { playerRoutes } from './player.routes';
import { matchRoutes } from './match.routes';

const router = Router();
const controller = new PeladaController();

router.use(requireAuth);

// Rotas globais de peladas e convites do usuário autenticado
router.get('/', controller.listMine);
router.post('/', controller.create);
router.post('/join', controller.join);
router.post('/invites/:inviteId/respond', controller.respondInvite);

// Rotas de uma pelada específica
router.get('/:peladaId', controller.getDetails);
router.put('/:peladaId', controller.update);
router.post('/:peladaId/regenerate-code', controller.regenerateCode);
router.post('/:peladaId/invites', controller.inviteUser);
router.post('/:peladaId/members/:userId/approve', controller.approveMember);
router.put('/:peladaId/members/:userId/role', controller.updateMemberRole);
router.delete('/:peladaId/members/:userId', controller.removeMember);

// Resgate ("pegar") e reversão de perfis legados
router.get('/:peladaId/unclaimed-players', controller.getUnclaimedPlayers);
router.post('/:peladaId/claim-player', controller.claimPlayer);
router.post('/:peladaId/create-my-player', controller.createMyPlayer);
router.post('/:peladaId/players/:playerId/unclaim', controller.unclaimPlayer);

// Jogadores da pelada
router.use('/:peladaId/players', playerRoutes);

// Partidas (Montar Pelada, Sorteio Salvo e Rateio/Pix)
router.use('/:peladaId/matches', matchRoutes);

export const peladaRoutes = router;
