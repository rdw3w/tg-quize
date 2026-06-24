const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const logger = require('../logger');
const config = require('../config');

class ReportGenerator {
  generateReport(userId, quizResult) {
    return new Promise((resolve, reject) => {
      const reportPath = path.join(config.files.reportDir, `Report_${userId}.pdf`);
      const doc = new PDFDocument();
      const stream = fs.createWriteStream(reportPath);
      doc.pipe(stream);
      doc.fontSize(22).text('Rudra Quiz System - Performance Report', { align: 'center' });
      doc.moveDown();
      doc.fontSize(14)
        .text(`User ID: ${userId}`)
        .text(`Score: ${quizResult.score}/${quizResult.total} (${quizResult.percentage}%)`)
        .text(`Duration: ${Math.round(quizResult.duration)} seconds`);
      doc.moveDown();
      doc.fontSize(12)
        .text(`✅ Correct: ${quizResult.score}`, { bold: true })
        .text(`❌ Wrong: ${quizResult.wrong}`, { bold: true })
        .text(`📈 Success Rate: ${quizResult.percentage}%`, { bold: true });
      doc.moveDown();
      doc.fontSize(11).text('Detailed Analysis:', { underline: true });
      doc.moveDown();
      quizResult.questions.forEach((q, idx) => {
        doc.fontSize(10)
          .text(`Q${idx + 1}: ${q.question}`, { bold: true })
          .text(`Options: A) ${q.option_a} | B) ${q.option_b} | C) ${q.option_c} | D) ${q.option_d}`)
          .text(`Your Answer: ${quizResult.answers[idx]} | Correct Answer: ${q.answer}`)
          .text(`Explanation: ${q.explanation}`, { oblique: true });
        if (idx < quizResult.questions.length - 1) {
          doc.moveDown();
        }
      });
      doc.end();
      stream.on('finish', () => {
        logger.info('Report generated', { userId, reportPath });
        resolve(reportPath);
      });
      stream.on('error', (err) => {
        logger.error('Report generation failed', { error: err.message });
        reject(err);
      });
    });
  }

  deleteReport(reportPath) {
    try {
      if (fs.existsSync(reportPath)) {
        fs.unlinkSync(reportPath);
        logger.info('Report deleted', { reportPath });
      }
    } catch (error) {
      logger.error('Failed to delete report', { reportPath, error: error.message });
    }
  }
}

module.exports = new ReportGenerator();