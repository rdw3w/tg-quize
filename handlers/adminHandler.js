const pdfProcessor = require('../utils/pdfProcessor');
const aiProcessor = require('../utils/aiProcessor');
const quizManager = require('../utils/quizManager');
const logger = require('../logger');
const config = require('../config');

const handleAdminStart = async (ctx) => {
  try {
    if (ctx.chat.type !== 'private') {
      return ctx.reply('❌ Admin commands only in private chats');
    }
    if (ctx.from.id !== config.bot.adminId) {
      return ctx.reply(config.messages.unauthorized);
    }
    ctx.reply(config.messages.adminWelcome);
  } catch (error) {
    logger.error('Admin start handler error', { error: error.message });
    ctx.reply('❌ An error occurred');
  }
};

const handlePDFUpload = async (ctx) => {
  try {
    if (ctx.chat.type === 'group' || ctx.chat.type === 'supergroup') {
      return;
    }
    if (ctx.from.id !== config.bot.adminId) {
      return ctx.reply('❌ Unauthorized access');
    }
    const document = ctx.message.document;
    if (!document.file_name.toLowerCase().endsWith('.pdf')) {
      return ctx.reply('❌ Please upload a valid PDF file');
    }
    const statusMsg = await ctx.reply(config.messages.pdfProcessing);
    try {
      const fileLink = await ctx.telegram.getFileLink(document.file_id);
      const text = await pdfProcessor.processPDF(fileLink);
      await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, '⏳ Text extracted. Contacting AI Engine...');
      const questions = await aiProcessor.generateQuizQuestions(text);
      quizManager.saveQuestions(questions);
      await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, config.messages.pdfSuccess);
      logger.info('PDF processed successfully', { fileName: document.file_name });
    } catch (error) {
      logger.error('PDF processing error', { error: error.message });
      await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, `❌ Error: ${error.message}`);
    }
  } catch (error) {
    logger.error('Document handler error', { error: error.message });
    ctx.reply('❌ An error occurred');
  }
};

module.exports = {
  handleAdminStart,
  handlePDFUpload,
};