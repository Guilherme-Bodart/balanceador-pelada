import { Request, Response, NextFunction } from 'express';
import { PeladaService } from '../services/pelada.service';
import { PlayerService } from '../services/player.service';

export class PeladaController {
  private peladaService: PeladaService;
  private playerService: PlayerService;

  constructor(
    peladaService: PeladaService = new PeladaService(),
    playerService: PlayerService = new PlayerService()
  ) {
    this.peladaService = peladaService;
    this.playerService = playerService;
  }

  public listMine = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.peladaService.listMyPeladas(req.authUser!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pelada = await this.peladaService.createPelada(
        req.authUser!.id,
        req.authUser!.displayName,
        req.body
      );
      res.status(201).json({
        success: true,
        data: pelada,
        message: `Pelada "${pelada.name}" criada com sucesso!`,
      });
    } catch (error) {
      next(error);
    }
  };

  public getDetails = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.peladaService.getPeladaDetails(
        req.params.peladaId,
        req.authUser!.id
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const updated = await this.peladaService.updatePelada(
        req.params.peladaId,
        req.authUser!.id,
        req.body
      );
      res.status(200).json({
        success: true,
        data: updated,
        message: 'Configurações da pelada atualizadas!',
      });
    } catch (error) {
      next(error);
    }
  };

  public regenerateCode = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const data = await this.peladaService.regenerateInviteCode(
        req.params.peladaId,
        req.authUser!.id
      );
      res.status(200).json({
        success: true,
        data,
        message: 'Novo código de convite gerado!',
      });
    } catch (error) {
      next(error);
    }
  };

  public join = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.peladaService.joinByInviteCode(
        req.authUser!.id,
        req.body?.inviteCode
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public inviteUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.peladaService.inviteByUsername(
        req.params.peladaId,
        req.authUser!.id,
        req.body?.username
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public respondInvite = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.peladaService.respondToInvite(
        req.authUser!.id,
        req.params.inviteId,
        Boolean(req.body?.accept)
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public approveMember = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.peladaService.approveMember(
        req.params.peladaId,
        req.authUser!.id,
        req.params.userId,
        Boolean(req.body?.approve)
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public updateMemberRole = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.peladaService.updateMemberRole(
        req.params.peladaId,
        req.authUser!.id,
        req.params.userId,
        req.body?.role
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public removeMember = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.peladaService.removeMember(
        req.params.peladaId,
        req.authUser!.id,
        req.params.userId
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public getUnclaimedPlayers = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      await this.peladaService.requireMembership(req.params.peladaId, req.authUser!.id);
      const players = await this.playerService.getUnclaimedPlayers(
        req.params.peladaId,
        req.authUser!.id
      );
      res.status(200).json({ success: true, data: players });
    } catch (error) {
      next(error);
    }
  };

  public claimPlayer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.peladaService.claimPlayer(
        req.params.peladaId,
        req.authUser!.id,
        req.body?.playerId
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public createMyPlayer = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.peladaService.createMyPlayer(
        req.params.peladaId,
        req.authUser!.id,
        req.body?.position
      );
      res.status(201).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public unclaimPlayer = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.peladaService.unclaimPlayer(
        req.params.peladaId,
        req.authUser!.id,
        req.params.playerId
      );
      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };
}
