import { mailProvider, type SendMailOptions } from '../config/mail.js';

export interface IMailService {
  sendPasswordResetCode(email: string, resetCode: string): Promise<void>;
}

export class MailService implements IMailService {
  constructor(
    private readonly provider: { sendMail: (options: SendMailOptions) => Promise<void> } = mailProvider
  ) {}

  public async sendPasswordResetCode(
    email: string,
    resetCode: string
  ): Promise<void> {
    await this.provider.sendMail({
      to: email,
      subject: 'Password Reset Code',
      text: `Your password reset code is: ${resetCode}\nThis code expires in 1 hour.`,
      html: `<p>Your password reset code is: <strong>${resetCode}</strong></p><p>This code expires in 1 hour.</p>`
    });
  }
}

export const mailService = new MailService();
