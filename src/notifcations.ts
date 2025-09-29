import nodemailer from 'nodemailer';
import { config } from './config';
import { PriceAlert, NotificationHandler } from './type';
import axios from 'axios';

// Email notification handler
export const sendEmailNotification: NotificationHandler = async (alert: PriceAlert): Promise<void> => {
  try {
    const transporter = nodemailer.createTransport(config.emailConfig);
    
    const direction = alert.direction === 'up' ? '📈 UP' : '📉 DOWN';
    const color = alert.direction === 'up' ? 'green' : 'red';
    
    const mailOptions = {
      from: config.emailConfig.auth.user,
      to: config.notificationEmail,
      subject: `CES Token Price Alert: ${direction} ${Math.abs(alert.changePercent).toFixed(2)}%`,
      html: `
        <h2>CES Token Price Alert</h2>
        <p><strong>Direction:</strong> <span style="color: ${color}">${direction}</span></p>
        <p><strong>Previous Price:</strong> $${alert.previousPrice.toFixed(6)}</p>
        <p><strong>Current Price:</strong> $${alert.currentPrice.toFixed(6)}</p>
        <p><strong>Change:</strong> ${alert.changePercent.toFixed(2)}%</p>
        <p><strong>Time:</strong> ${alert.timestamp.toLocaleString()}</p>
        <hr>
        <p><small>Token Address: ${config.cesTokenAddress}</small></p>
      `
    };
    
    await transporter.sendMail(mailOptions);
    console.log('Email notification sent successfully');
  } catch (error) {
    console.error('Error sending email notification:', error);
    throw error;
  }
};

// Console notification handler (for testing)
export const sendConsoleNotification: NotificationHandler = async (alert: PriceAlert): Promise<void> => {
  const direction = alert.direction === 'up' ? '📈 UP' : '📉 DOWN';
  console.log('\n=== PRICE ALERT ===');
  console.log(`Direction: ${direction}`);
  console.log(`Previous Price: $${alert.previousPrice.toFixed(6)}`);
  console.log(`Current Price: $${alert.currentPrice.toFixed(6)}`);
  console.log(`Change: ${alert.changePercent.toFixed(2)}%`);
  console.log(`Time: ${alert.timestamp.toLocaleString()}`);
  console.log('==================\n');
};

