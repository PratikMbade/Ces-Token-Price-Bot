"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendConsoleNotification = exports.sendEmailNotification = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const config_1 = require("./config");
// Email notification handler
const sendEmailNotification = async (alert) => {
    try {
        const transporter = nodemailer_1.default.createTransport(config_1.config.emailConfig);
        const direction = alert.direction === 'up' ? '📈 UP' : '📉 DOWN';
        const color = alert.direction === 'up' ? 'green' : 'red';
        const mailOptions = {
            from: config_1.config.emailConfig.auth.user,
            to: config_1.config.notificationEmail,
            subject: `CES Token Price Alert: ${direction} ${Math.abs(alert.changePercent).toFixed(2)}%`,
            html: `
        <h2>CES Token Price Alert</h2>
        <p><strong>Direction:</strong> <span style="color: ${color}">${direction}</span></p>
        <p><strong>Previous Price:</strong> $${alert.previousPrice.toFixed(6)}</p>
        <p><strong>Current Price:</strong> $${alert.currentPrice.toFixed(6)}</p>
        <p><strong>Change:</strong> ${alert.changePercent.toFixed(2)}%</p>
        <p><strong>Time:</strong> ${alert.timestamp.toLocaleString()}</p>
        <hr>
        <p><small>Token Address: ${config_1.config.cesTokenAddress}</small></p>
      `
        };
        await transporter.sendMail(mailOptions);
        console.log('Email notification sent successfully');
    }
    catch (error) {
        console.error('Error sending email notification:', error);
        throw error;
    }
};
exports.sendEmailNotification = sendEmailNotification;
// Console notification handler (for testing)
const sendConsoleNotification = async (alert) => {
    const direction = alert.direction === 'up' ? '📈 UP' : '📉 DOWN';
    console.log('\n=== PRICE ALERT ===');
    console.log(`Direction: ${direction}`);
    console.log(`Previous Price: $${alert.previousPrice.toFixed(6)}`);
    console.log(`Current Price: $${alert.currentPrice.toFixed(6)}`);
    console.log(`Change: ${alert.changePercent.toFixed(2)}%`);
    console.log(`Time: ${alert.timestamp.toLocaleString()}`);
    console.log('==================\n');
};
exports.sendConsoleNotification = sendConsoleNotification;
