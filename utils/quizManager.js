const fs = require('fs');
const path = require('path');
const logger = require('../logger');
const config = require('../config');

class QuizManager {
  constructor() {
    this.activeQuizzes = {};
    this.dataDir = config.files.dataDir;
    this.ensureDataDir();
  }

  ensureDataDir() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
      logger.info('Data directory created');
    }
  }

  getSessionKey(chatId, userId) {
    return `${chatId}_${userId}`;
  }

  saveQuestions(questions) {
    try {
      questions.forEach(q => {
        const topicKey = (q.topic || 'General').replace(/\s+/g, '_').toLowerCase();
        const filePath = path.join(this.dataDir, `${topicKey}.json`);
        let currentData = [];
        if (fs.existsSync(filePath)) {
          try {
            currentData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
          } catch (e) {
            logger.warn('Failed to parse existing questions file', { topicKey });
          }
        }
        currentData.push(q);
        fs.writeFileSync(filePath, JSON.stringify(currentData, null, 2));
      });
      logger.info('Questions saved', { count: questions.length });
    } catch (error) {
      logger.error('Failed to save questions', { error: error.message });
      throw error;
    }
  }

  getAvailableTopics() {
    try {
      return fs.readdirSync(this.dataDir).filter(file => file.endsWith('.json')).map(file => file.replace('.json', ''));
    } catch (error) {
      logger.error('Failed to get topics', { error: error.message });
      return [];
    }
  }

  getQuestionsByTopic(topic) {
    try {
      const filePath = path.join(this.dataDir, `${topic}.json`);
      const data = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      logger.error('Failed to get questions', { topic, error: error.message });
      return [];
    }
  }

  getRandomQuestions(count = 5) {
    try {
      const topics = this.getAvailableTopics();
      let pool = [];
      topics.forEach(topic => {
        const questions = this.getQuestionsByTopic(topic);
        pool = pool.concat(questions);
      });
      pool.sort(() => Math.random() - 0.5);
      return pool.slice(0, count);
    } catch (error) {
      logger.error('Failed to get random questions', { error: error.message });
      return [];
    }
  }

  startQuiz(chatId, userId, questions) {
    const sessionKey = this.getSessionKey(chatId, userId);
    this.activeQuizzes[sessionKey] = {
      questions,
      answers: [],
      current_index: 0,
      score: 0,
      startTime: new Date(),
    };
    logger.info('Quiz started', { sessionKey, questionCount: questions.length });
  }

  getQuizState(chatId, userId) {
    return this.activeQuizzes[this.getSessionKey(chatId, userId)] || null;
  }

  updateAnswer(chatId, userId, answer) {
    const sessionKey = this.getSessionKey(chatId, userId);
    const state = this.activeQuizzes[sessionKey];
    if (!state) return false;
    state.answers.push(answer);
    const currentQuestion = state.questions[state.current_index];
    if (answer === currentQuestion.answer) {
      state.score++;
    }
    state.current_index++;
    return true;
  }

  finishQuiz(chatId, userId) {
    const sessionKey = this.getSessionKey(chatId, userId);
    const state = this.activeQuizzes[sessionKey];
    if (!state) return null;
    const result = {
      total: state.questions.length,
      score: state.score,
      wrong: state.questions.length - state.score,
      percentage: ((state.score / state.questions.length) * 100).toFixed(2),
      questions: state.questions,
      answers: state.answers,
      duration: (new Date() - state.startTime) / 1000,
    };
    delete this.activeQuizzes[sessionKey];
    logger.info('Quiz finished', { sessionKey, score: result.score, total: result.total });
    return result;
  }
}

module.exports = new QuizManager();