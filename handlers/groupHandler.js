const quizManager = require('../utils/quizManager');
const reportGenerator = require('../utils/reportGenerator');
const { Markup } = require('telegraf');
const logger = require('../logger');
const config = require('../config');

const isGroupChat = (ctx) => {
  return ctx.chat.type === 'group' || ctx.chat.type === 'supergroup';
};

const handleGroupStart = (ctx) => {
  if (!isGroupChat(ctx)) {
    return ctx.reply(config.messages.unauthorized);
  }
  ctx.reply(config.messages.groupWelcome);
};

const handleQuizCommand = async (ctx) => {
  try {
    if (!isGroupChat(ctx)) {
      return ctx.reply(config.messages.unauthorized);
    }
    const topics = quizManager.getAvailableTopics();
    if (topics.length === 0) {
      return ctx.reply(config.messages.noPdfData);
    }
    const buttons = topics.map(t => [
      Markup.button.callback(t.replace(/_/g, ' ').toUpperCase(), `start_topic:${t}`),
    ]);
    ctx.reply(config.messages.chooseTopicTitle, Markup.inlineKeyboard(buttons));
  } catch (error) {
    logger.error('Quiz command error', { error: error.message });
    ctx.reply('❌ An error occurred');
  }
};

const handleRandomQuiz = async (ctx) => {
  try {
    if (!isGroupChat(ctx)) {
      return ctx.reply(config.messages.unauthorized);
    }
    const topics = quizManager.getAvailableTopics();
    if (topics.length === 0) {
      return ctx.reply(config.messages.qbankEmpty);
    }
    const questions = quizManager.getRandomQuestions(config.quiz.questionsPerSession);
    if (questions.length === 0) {
      return ctx.reply('❌ No questions available');
    }
    quizManager.startQuiz(ctx.chat.id, ctx.from.id, questions);
    await sendNextQuestion(ctx, ctx.from.id, ctx.chat.id);
  } catch (error) {
    logger.error('Random quiz error', { error: error.message });
    ctx.reply('❌ An error occurred');
  }
};

const handleTopicSelect = async (ctx) => {
  try {
    const topic = ctx.match[1];
    const questions = quizManager.getQuestionsByTopic(topic);
    if (questions.length === 0) {
      return ctx.reply('❌ No questions available for this topic');
    }
    const shuffled = questions.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, config.quiz.questionsPerSession);
    quizManager.startQuiz(ctx.chat.id, ctx.from.id, selected);
    await ctx.deleteMessage();
    await sendNextQuestion(ctx, ctx.from.id, ctx.chat.id);
  } catch (error) {
    logger.error('Topic select error', { error: error.message });
    ctx.answerCbQuery('❌ Error loading questions', { show_alert: true });
  }
};

const sendNextQuestion = async (ctx, userId, chatId) => {
  try {
    const state = quizManager.getQuizState(chatId, userId);
    if (!state) return;
    if (state.current_index >= state.questions.length) {
      return await finishQuiz(ctx, userId, chatId);
    }
    const q = state.questions[state.current_index];
    const text = `📝 *Question ${state.current_index + 1}/${state.questions.length}*\n\n${q.question}\n\nA) ${q.option_a}\nB) ${q.option_b}\nC) ${q.option_c}\nD) ${q.option_d}`;
    const keyboard = Markup.inlineKeyboard([
      [
        Markup.button.callback('A', `ans:${userId}:${chatId}:A`),
        Markup.button.callback('B', `ans:${userId}:${chatId}:B`),
        Markup.button.callback('C', `ans:${userId}:${chatId}:C`),
        Markup.button.callback('D', `ans:${userId}:${chatId}:D`),
      ],
    ]);
    await ctx.telegram.sendMessage(chatId, text, {
      parse_mode: 'Markdown',
      ...keyboard,
    });
  } catch (error) {
    logger.error('Send question error', { error: error.message });
  }
};

const handleAnswer = async (ctx) => {
  try {
    const userId = parseInt(ctx.match[1]);
    const chatId = parseInt(ctx.match[2]);
    const answer = ctx.match[3];
    if (ctx.from.id !== userId) {
      return ctx.answerCbQuery('❌ This quiz session is not yours', { show_alert: true });
    }
    const state = quizManager.getQuizState(chatId, userId);
    if (!state) {
      return ctx.answerCbQuery('❌ No active session found');
    }
    quizManager.updateAnswer(chatId, userId, answer);
    await ctx.deleteMessage();
    await sendNextQuestion(ctx, userId, chatId);
  } catch (error) {
    logger.error('Answer handler error', { error: error.message });
    ctx.answerCbQuery('❌ An error occurred');
  }
};

const finishQuiz = async (ctx, userId, chatId) => {
  try {
    const result = quizManager.finishQuiz(chatId, userId);
    if (!result) return;
    const resultText = `📊 *Quiz Results*\n\n✅ Correct: ${result.score}\n❌ Wrong: ${result.wrong}\n📈 Percentage: ${result.percentage}%\n\n📄 Generating detailed report...`;
    await ctx.telegram.sendMessage(chatId, resultText, { parse_mode: 'Markdown' });
    const reportPath = await reportGenerator.generateReport(userId, result);
    await ctx.telegram.sendDocument(chatId, { source: reportPath }, { caption: '📜 Download Complete Quiz Evaluation Report' });
    reportGenerator.deleteReport(reportPath);
  } catch (error) {
    logger.error('Finish quiz error', { error: error.message });
    ctx.reply('❌ Error generating report');
  }
};

const handleLeaderboard = (ctx) => {
  if (!isGroupChat(ctx)) return;
  ctx.reply('🏆 Leaderboard metrics logged under Railway active thread profiles.');
};

const handleResult = (ctx) => {
  if (!isGroupChat(ctx)) return;
  ctx.reply('Finish an ongoing quiz module to automatically generate analytical evaluation sheets.');
};

module.exports = {
  handleGroupStart,
  handleQuizCommand,
  handleRandomQuiz,
  handleTopicSelect,
  handleAnswer,
  handleLeaderboard,
  handleResult,
  sendNextQuestion,
  finishQuiz,
};