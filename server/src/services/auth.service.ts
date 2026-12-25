import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';
import {
  userRepository,
  type IUserRepository
} from '../repositories/user.repository.js';
import { mailService, type IMailService } from './mail.service.js';
import type {
  ForgotPasswordDTO,
  LoginUserDTO,
  RegisterUserDTO,
  ResetPasswordDTO
} from '../types/user.types.js';

const BCRYPT_SALT_ROUNDS = 10;
const RESET_CODE_EXPIRATION_MS = 60 * 60 * 1000;

export class AuthService {
  constructor(
    private readonly users: IUserRepository = userRepository,
    private readonly mailer: IMailService = mailService
  ) {}

  public async register(data: RegisterUserDTO): Promise<{ userId: string }> {
    const existingUser = await this.users.findByEmail(data.email);
    if (existingUser) {
      throw new AppError(
        409,
        ERROR_CODES.EMAIL_ALREADY_EXISTS,
        'An account with this email already exists.'
      );
    }

    const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
    const hashedPassword = await bcrypt.hash(data.password, salt);

    const createdUser = await this.users.create({
      name: data.name,
      email: data.email,
      password: hashedPassword
    });

    return { userId: createdUser._id.toString() };
  }

  public async login(data: LoginUserDTO): Promise<{ token: string }> {
    const user = await this.users.findByEmail(data.email);
    if (!user) {
      throw new AppError(
        401,
        ERROR_CODES.INVALID_CREDENTIALS,
        'Invalid email or password.'
      );
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.password);
    if (!isPasswordValid) {
      throw new AppError(
        401,
        ERROR_CODES.INVALID_CREDENTIALS,
        'Invalid email or password.'
      );
    }

    const token = jwt.sign(
      { id: user._id.toString() },
      env.TOKEN_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] }
    );

    return { token };
  }

  public async forgotPassword(data: ForgotPasswordDTO): Promise<void> {
    const user = await this.users.findByEmail(data.email);
    if (!user) {
      throw new AppError(
        404,
        ERROR_CODES.USER_NOT_FOUND,
        'No account found with the specified email.'
      );
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetCode = resetCode;
    user.resetCodeExpires = new Date(Date.now() + RESET_CODE_EXPIRATION_MS);

    await this.users.save(user);
    await this.mailer.sendPasswordResetCode(user.email, resetCode);
  }

  public async resetPassword(data: ResetPasswordDTO): Promise<void> {
    const user = await this.users.findByResetCode(
      data.email,
      data.code,
      new Date()
    );

    if (!user) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_RESET_CODE,
        'Reset code is invalid or has expired.'
      );
    }

    const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
    user.password = await bcrypt.hash(data.newPassword, salt);
    user.resetCode = null;
    user.resetCodeExpires = null;

    await this.users.save(user);
  }
}

export const authService = new AuthService();
