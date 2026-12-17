import { Request, Response, NextFunction } from 'express';
import { PlayerService } from '../services/player.service';
import { PeladaService } from '../services/pelada.service';

export class PlayerController {
  private playerService: PlayerService;
  private peladaService: PeladaService;

  constructor(
    playerService: PlayerService = new PlayerService(),
    peladaService: PeladaService = new PeladaService()
  ) {
    this.playerService = playerService;
    this.peladaService = peladaService;
  }

  public getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId } = req.params;
      await this.peladaService.requireMembership(peladaId, req.authUser!.id);
      const players = await this.playerService.getAllPlayers(peladaId, req.authUser!.id);
      res.status(200).json({ success: true, data: players });
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId, id } = req.params;
      await this.peladaService.requireMembership(peladaId, req.authUser!.id);
      const player = await this.playerService.getPlayerById(peladaId, id, req.authUser!.id);

      if (!player) {
        res.status(404).json({ success: false, message: 'Jogador não encontrado.' });
        return;
      }

      res.status(200).json({ success: true, data: player });
    } catch (error) {
      next(error);
    }
  };

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId } = req.params;
      await this.peladaService.requireMembership(peladaId, req.authUser!.id, {
        requireAdmin: true,
      });

      const { name, photoUrl, position, physicalRating, basePhysicalRating, baseSkillRating } =
        req.body;
      const player = await this.playerService.createPlayer(
        peladaId,
        {
          name,
          photoUrl,
          position,
          physicalRating: physicalRating !== undefined ? Number(physicalRating) : undefined,
          basePhysicalRating:
            basePhysicalRating !== undefined ? Number(basePhysicalRating) : undefined,
          baseSkillRating: baseSkillRating !== undefined ? Number(baseSkillRating) : undefined,
        },
        req.authUser!.id
      );

      res.status(201).json({
        success: true,
        data: player,
        message: 'Jogador cadastrado com sucesso!',
      });
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId, id } = req.params;
      const membership = await this.peladaService.requireMembership(peladaId, req.authUser!.id);
      const isAdmin = membership.role === 'ADMIN';

      const { name, photoUrl, position, physicalRating, basePhysicalRating, baseSkillRating } =
        req.body;

      const player = await this.playerService.updatePlayer(
        peladaId,
        id,
        req.authUser!.id,
        isAdmin,
        {
          name,
          photoUrl,
          position,
          physicalRating: physicalRating !== undefined ? Number(physicalRating) : undefined,
          basePhysicalRating:
            basePhysicalRating !== undefined ? Number(basePhysicalRating) : undefined,
          baseSkillRating: baseSkillRating !== undefined ? Number(baseSkillRating) : undefined,
        }
      );

      res.status(200).json({
        success: true,
        data: player,
        message: 'Jogador atualizado com sucesso!',
      });
    } catch (error) {
      next(error);
    }
  };

  public delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId, id } = req.params;
      await this.peladaService.requireMembership(peladaId, req.authUser!.id, {
        requireAdmin: true,
      });
      await this.playerService.deletePlayer(peladaId, id);
      res.status(200).json({ success: true, message: 'Jogador excluído com sucesso!' });
    } catch (error) {
      next(error);
    }
  };

  public addRating = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId, id } = req.params;
      await this.peladaService.requireMembership(peladaId, req.authUser!.id);
      const { skill, physical, value } = req.body;

      const result = await this.playerService.addRating(peladaId, id, req.authUser!.id, {
        skill: skill !== undefined ? Number(skill) : undefined,
        physical: physical !== undefined ? Number(physical) : undefined,
        value: value !== undefined ? Number(value) : undefined,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };

  public monthlyReset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId } = req.params;
      await this.peladaService.requireMembership(peladaId, req.authUser!.id, {
        requireAdmin: true,
      });

      const result = await this.playerService.performMonthlyReset(peladaId);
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
