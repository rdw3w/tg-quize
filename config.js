module.exports = {
  bot: {
    token: process.env.BOT_TOKEN || 'YOUR_TELEGRAM_BOT_TOKEN',
    adminId: parseInt(process.env.ADMIN_ID) || 123456789,
  },
  api: {
    aiUrl: 'https://rudra-6gemini-api.rudrasingh221204.workers.dev/chat',
    timeout: 60000,
  },
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development',
  },
  quiz: {
    questionsPerSession: 5,
    pdfTextLimit: 4000,
    pdfMinLength: 100,
  },
  files: {
    dataDir: './data',
    reportDir: './',
  },
  messages: {
    adminWelcome: 'Welcome Admin! Upload a PDF book here to automatically generate quizzes.',
    groupWelcome: 'Rudra Quiz Bot is Active! Use /quiz or /randomquiz here.',
    unauthorized: 'This bot works only in authorized groups.',
    noPdfData: 'No quiz data available yet. Please ask Admin to upload books.',
    pdfProcessing: 'Downloading and parsing PDF chunks... Please wait.',
    pdfSuccess: 'Quiz Database successfully generated and saved dynamically.',
    qbankEmpty: 'Question Bank is empty.',
    chooseTopicTitle: 'Choose a Topic to start your quiz session:',
  },
};