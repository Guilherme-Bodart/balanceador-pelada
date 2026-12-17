import { Request, Response, NextFunction } from 'express';
import { MatchService } from '../services/match.service';

export class MatchController {
  private matchService: MatchService;

  constructor(matchService: MatchService = new MatchService()) {
    this.matchService = matchService;
  }

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.matchService.listMatches(req.params.peladaId, req.authUser!.id);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.matchService.getMatchDetails(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.matchService.createMatch(
        req.params.peladaId,
        req.authUser!.id,
        req.body
      );
      res.status(201).json({
        success: true,
        data,
        message: 'Partida criada! Lista de presença aberta.',
      });
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.matchService.updateMatch(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id,
        req.body
      );
      res.status(200).json({
        success: true,
        data,
        message: 'Partida atualizada!',
      });
    } catch (error) {
      next(error);
    }
  };

  public delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.matchService.deleteMatch(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id
      );
      res.status(200).json({ success: true, message: result.message });
    } catch (error) {
      next(error);
    }
  };

  public rsvp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.matchService.rsvp(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id,
        req.body?.status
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

  public adminSetAttendance = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const data = await this.matchService.adminSetAttendance(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id,
        req.body
      );
      res.status(200).json({
        success: true,
        data,
        message: 'Lista de presença atualizada!',
      });
    } catch (error) {
      next(error);
    }
  };

  public draw = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.matchService.drawMatchTeams(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id,
        req.body || {}
      );
      res.status(200).json({
        success: true,
        data,
        message: 'Times sorteados e salvos na partida!',
      });
    } catch (error) {
      next(error);
    }
  };

  public toggleExempt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.matchService.toggleExempt(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id,
        req.params.playerId,
        Boolean(req.body?.isExempt)
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  public claimPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.matchService.claimPayment(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id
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

  public updatePaymentStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const data = await this.matchService.updatePaymentStatus(
        req.params.peladaId,
        req.params.matchId,
        req.authUser!.id,
        req.params.playerId,
        req.body?.paymentStatus
      );
      res.status(200).json({
        success: true,
        data,
        message: 'Status de pagamento atualizado!',
      });
    } catch (error) {
      next(error);
    }
  };
}
