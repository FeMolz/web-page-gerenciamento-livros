import nodemailer, { type Transporter } from 'nodemailer';
import { env } from './env.js';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export class MailProvider {
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    if (env.GMAIL_USER && env.GMAIL_PASS) {
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: env.GMAIL_USER,
          pass: env.GMAIL_PASS
        }
      });
      return this.transporter;
    }

    if (env.SMTP_HOST && env.SMTP_PASS) {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: {
          user: env.SMTP_USER ?? env.GMAIL_USER ?? '',
          pass: env.SMTP_PASS
        }
      });
      return this.transporter;
    }

    throw new AppError(
      503,
      ERROR_CODES.MAIL_SERVICE_UNAVAILABLE,
      'Email service is not configured.'
    );
  }

  public async sendMail(options: SendMailOptions): Promise<void> {
    const transporter = this.getTransporter();
    const fromAddress =
      env.MAIL_FROM ??
      env.GMAIL_USER ??
      env.SMTP_USER ??
      '"Web Book Manager" <noreply@bookmanager.com>';

    try {
      await transporter.sendMail({
        from: fromAddress,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html
      });
    } catch (error: unknown) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        502,
        ERROR_CODES.MAIL_SEND_FAILED,
        'Failed to send email.'
      );
    }
  }
}

export const mailProvider = new MailProvider();
