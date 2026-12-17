import { Request, Response, NextFunction } from 'express';
import { UserService } from '../services/user.service';

export class UserController {
  private userService: UserService;

  constructor(userService: UserService = new UserService()) {
    this.userService = userService;
  }

  public getAvatar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const avatar = await this.userService.getAvatarBinary(userId);
      if (!avatar) {
        res.status(404).json({ success: false, message: 'Avatar não encontrado.' });
        return;
      }

      res.setHeader('Content-Type', avatar.mimeType);
      res.setHeader('Content-Length', String(avatar.sizeBytes));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.status(200).send(Buffer.from(avatar.data));
    } catch (error) {
      next(error);
    }
  };

  public updateMyProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const updated = await this.userService.updateMyProfile(req.authUser!.id, req.body);
      res.status(200).json({
        success: true,
        data: updated,
        message: 'Perfil atualizado com sucesso!',
      });
    } catch (error) {
      next(error);
    }
  };

  public searchUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const users = await this.userService.searchUsers(q, req.authUser!.id);
      res.status(200).json({
        success: true,
        data: users,
      });
    } catch (error) {
      next(error);
    }
  };
}
