const pdfParse = require('pdf-parse');
const axios = require('axios');
const logger = require('../logger');

const extractTextFromPDF = async (buffer) => {
  try {
    const pdfData = await pdfParse(buffer);
    return pdfData.text;
  } catch (error) {
    logger.error('PDF extraction failed', { error: error.message });
    throw new Error('Failed to extract text from PDF');
  }
};

const downloadPDFFromTelegram = async (fileLink) => {
  try {
    const response = await axios({
      url: fileLink.href,
      responseType: 'arraybuffer',
      timeout: 30000,
    });
    return Buffer.from(response.data);
  } catch (error) {
    logger.error('PDF download failed', { error: error.message });
    throw new Error('Failed to download PDF from Telegram');
  }
};

const validatePDFText = (text, minLength = 100) => {
  if (!text || text.trim().length < minLength) {
    return false;
  }
  return true;
};

const processPDF = async (fileLink, minTextLength = 100) => {
  logger.info('Processing PDF', { fileLink: fileLink.href });
  try {
    const buffer = await downloadPDFFromTelegram(fileLink);
    const text = await extractTextFromPDF(buffer);
    if (!validatePDFText(text, minTextLength)) {
      throw new Error(`PDF text too short (min: ${minTextLength} chars)`);
    }
    logger.info('PDF processed successfully', { textLength: text.length });
    return text;
  } catch (error) {
    logger.error('PDF processing error', { error: error.message });
    throw error;
  }
};

module.exports = {
  extractTextFromPDF,
  downloadPDFFromTelegram,
  validatePDFText,
  processPDF,
};