import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (!transporter) {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      throw new Error(
        'SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are missing in server .env'
      );
    }

    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === 'true',
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendTeamCredentialsEmail({ toEmail, password }) {
  const mailer = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await mailer.sendMail({
    from,
    to: toEmail,
    subject: 'Your clockwrk Team Review Credentials',
    text: [
      'You have been added as a team reviewer on clockwrk.',
      '',
      `Email: ${toEmail}`,
      `Password: ${password}`,
      '',
      'Use these credentials whenever you open a shared Team Review Link to add pins, resolve feedback, or approve designs.',
    ].join('\n'),
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 460px; margin: 0 auto; padding: 24px; background: #1e1e1e; color: #ffffff; border-radius: 10px;">
        <h2 style="margin: 0 0 12px; font-size: 18px; color: #0d99ff;">clockwrk Team Access</h2>
        <p style="margin: 0 0 16px; font-size: 13px; color: #b3b3b3;">
          Your Team Lead added you as a design reviewer. Sign in with the credentials below when opening any shared <strong>Team Review Link</strong>:
        </p>
        <div style="background: #2c2c2c; border: 1px solid #3e3e3e; border-radius: 6px; padding: 14px; font-size: 13px;">
          <p style="margin: 0 0 8px;"><strong>Email:</strong> ${toEmail}</p>
          <p style="margin: 0;"><strong>Unique Password:</strong> <code style="background: #383838; padding: 2px 6px; border-radius: 4px; color: #4ce0a0;">${password}</code></p>
        </div>
      </div>
    `,
  });
}