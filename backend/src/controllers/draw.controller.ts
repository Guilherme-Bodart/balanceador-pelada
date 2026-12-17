import { Request, Response, NextFunction } from 'express';
import { DrawService } from '../services/draw.service';
import { PeladaService } from '../services/pelada.service';

export class DrawController {
  private drawService: DrawService;
  private peladaService: PeladaService;

  constructor(
    drawService: DrawService = new DrawService(),
    peladaService: PeladaService = new PeladaService()
  ) {
    this.drawService = drawService;
    this.peladaService = peladaService;
  }

  public draw = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { peladaId, playerIds, playersPerTeam, goalkeeperIds } = req.body;

      await this.peladaService.requireMembership(peladaId, req.authUser!.id);

      const result = await this.drawService.drawTeams(
        {
          peladaId,
          playerIds,
          playersPerTeam: Number(playersPerTeam),
          goalkeeperIds: Array.isArray(goalkeeperIds) ? goalkeeperIds : undefined,
        },
        req.authUser!.id
      );

      res.status(200).json({
        success: true,
        data: result,
        message: 'Times sorteados e perfeitamente equilibrados!',
      });
    } catch (error) {
      next(error);
    }
  };
}
