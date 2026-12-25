import type { Request, Response } from 'express';
import { authService, type AuthService } from '../services/auth.service.js';
import type {
  ForgotPasswordDTO,
  LoginUserDTO,
  RegisterUserDTO,
  ResetPasswordDTO
} from '../types/user.types.js';

export class AuthController {
  constructor(private readonly service: AuthService = authService) {}

  public register = async (req: Request, res: Response): Promise<void> => {
    const body = req.body as RegisterUserDTO;
    const result = await this.service.register(body);
    res.status(201).json(result);
  };

  public login = async (req: Request, res: Response): Promise<void> => {
    const body = req.body as LoginUserDTO;
    const result = await this.service.login(body);
    res.status(200).json(result);
  };

  public forgotPassword = async (req: Request, res: Response): Promise<void> => {
    const body = req.body as ForgotPasswordDTO;
    await this.service.forgotPassword(body);
    res.status(200).json({
      message: 'Password reset code sent to email.'
    });
  };

  public resetPassword = async (req: Request, res: Response): Promise<void> => {
    const body = req.body as ResetPasswordDTO;
    await this.service.resetPassword(body);
    res.status(200).json({
      message: 'Password updated successfully.'
    });
  };
}

export const authController = new AuthController();
