import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (env.smtpHost) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
    });
  } else {
    // Dev console / JSON transport
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }
  return transporter;
}

export async function sendEmail({ to, subject, text, html, attachments = [] }) {
  const transport = getTransporter();
  const payload = {
    from: env.smtpFrom,
    to: Array.isArray(to) ? to.join(', ') : to,
    subject,
    text,
    html,
    attachments,
  };

  if (!env.smtpHost) {
    console.log('\n[EMAIL ADAPTER - CONSOLE]');
    console.log(`  To:      ${payload.to}`);
    console.log(`  Subject: ${payload.subject}`);
    console.log(`  Body:    ${payload.text}\n`);
  }

  const info = await transport.sendMail(payload);
  return {
    delivered: true,
    mode: env.smtpHost ? 'smtp' : 'console',
    messageId: info.messageId,
  };
}
