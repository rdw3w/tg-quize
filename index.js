const { Telegraf, Markup } = require('telegraf');
const axios = require('axios');
const pdfParse = require('pdf-parse');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const http = require('http');
const path = require('path');

// --- CONFIGURATION ---
// Railway me Environment Variables (Variables Tab) me BOT_TOKEN aur ADMIN_ID zaroor dalein.
const BOT_TOKEN = process.env.BOT_TOKEN || "YOUR_TELEGRAM_BOT_TOKEN";
const ADMIN_ID = parseInt(process.env.ADMIN_ID) || 123456789; 
const AI_API_URL = "https://rudra-6gemini-api.rudrasingh221204.workers.dev/chat";

const bot = new Telegraf(BOT_TOKEN);

// Directories Setup
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

// Global States for Active Quizzes
// Structure: { chat_id_user_id: { questions: [], answers: [], current_index: 0, score: 0 } }
const ACTIVE_QUIZZES = {};

// --- HELPER FUNCTIONS ---
function isGroup(ctx) {
    return ctx.chat.type === 'group' || ctx.chat.type === 'supergroup';
}

function getAvailableTopics() {
    return fs.readdirSync(DATA_DIR)
        .filter(file => file.endsWith('.json'))
        .map(file => file.replace('.json', ''));
}

async function queryRudraAI(prompt) {
    try {
        const encodedPrompt = encodeURIComponent(prompt);
        const response = await axios.get(`${AI_API_URL}?message=${encodedPrompt}`, { timeout: 60000 });
        return response.data;
    } catch (error) {
        console.error("AI API Error:", error.message);
        return null;
    }
}

// --- ADMIN PANEL (Private Chats Only) ---
bot.start((ctx) => {
    if (!isGroup(ctx)) {
        if (ctx.from.id !== ADMIN_ID) {
            return ctx.reply("This bot works only in authorized groups.");
        }
        return ctx.reply("Welcome Admin! Upload a PDF book here to automatically generate quizzes.");
    }
    return ctx.reply("Rudra Quiz Bot is Active! Use /quiz or /randomquiz here.");
});

// Admin PDF Processing Handle
bot.on('document', async (ctx) => {
    if (isGroup(ctx)) return;
    if (ctx.from.id !== ADMIN_ID) return ctx.reply("Unauthorized access.");

    const { file_id, file_name } = ctx.message.document;
    if (!file_name.toLowerCase().endsWith('.pdf')) {
        return ctx.reply("Please upload a valid PDF file.");
    }

    const statusMsg = await ctx.reply("Downloading and parsing PDF chunks... Please wait.");

    try {
        // Download from telegram
        const fileLink = await ctx.telegram.getFileLink(file_id);
        const response = await axios({ url: fileLink.href, responseType: 'arraybuffer' });
        const buffer = Buffer.from(response.data);

        // PDF Text Extraction
        const pdfData = await pdfParse(buffer);
        const text = pdfData.text;

        if (!text || text.trim().length < 100) {
            return ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, "PDF text is too short or unreadable.");
        }

        await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, "Text extracted successfully. Contacting Rudra Gemini AI Engine...");

        // Chunk processing (Taking first 4000 characters to keep context clean and avoid API payload limits)
        const contentChunk = text.substring(0, 4000);

        const aiPrompt = `Analyze this content and generate a mixed batch of 5 high-quality conceptual questions (SSC CGL MCQ, True/False, Fill in blanks).
Strictly return data ONLY as a valid raw JSON array of objects. No markdown backticks, no wrap text.
Format:
[
  {
    "topic": "TopicName",
    "question": "Question text?",
    "option_a": "Opt A", "option_b": "Opt B", "option_c": "Opt C", "option_d": "Opt D",
    "answer": "A",
    "explanation": "Detailed explanation",
    "difficulty": "Hard"
  }
]
Content: ${contentChunk}`;

        const aiResponse = await queryRudraAI(aiPrompt);
        if (!aiResponse) {
            return ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, "AI API failed to process text. Check logs.");
        }

        // Clean markdown code block wraps if injected by AI
        let cleanJsonStr = aiResponse.toString().replace(/```json/g, '').replace(/```/g, '').trim();
        const questions = JSON.parse(cleanJsonStr);

        // Save into local structured JSON DB
        questions.forEach(q => {
            const topicKey = (q.topic || 'General').replace(/\s+/g, '_').toLowerCase();
            const filePath = path.join(DATA_DIR, `${topicKey}.json`);

            let currentData = [];
            if (fs.existsSync(filePath)) {
                try { currentData = JSON.parse(fs.readFileSync(filePath, 'utf-8')); } catch(e){}
            }
            currentData.push(q);
            fs.writeFileSync(filePath, JSON.stringify(currentData, null, 2));
        });

        await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, "🎉 Quiz Database successfully generated and saved dynamically.");

    } catch (err) {
        console.error(err);
        await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, null, "Error processing file: " + err.message);
    }
});

// --- GROUP COMMANDS ---
bot.command(['quiz', 'topicquiz'], async (ctx) => {
    if (!isGroup(ctx)) return ctx.reply("This bot works only in authorized groups.");

    const topics = getAvailableTopics();
    if (topics.length === 0) return ctx.reply("No quiz data available yet. Please ask Admin to upload books.");

    const buttons = topics.map(t => [Markup.button.callback(t.replace(/_/g, ' ').toUpperCase(), `start_topic:${t}`)]);
    return ctx.reply("Choose a Topic to start your quiz session:", Markup.inlineKeyboard(buttons));
});

bot.command('randomquiz', async (ctx) => {
    if (!isGroup(ctx)) return ctx.reply("This bot works only in authorized groups.");

    const topics = getAvailableTopics();
    if (topics.length === 0) return ctx.reply("Question Bank is empty.");

    // Load random items from mixed topics
    let pool = [];
    topics.forEach(t => {
        const fileContent = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${t}.json`), 'utf-8'));
        pool = pool.concat(fileContent);
    });

    if (pool.length === 0) return ctx.reply("No questions available.");
    pool.sort(() => 0.5 - Math.random());
    const selectedQuestions = pool.slice(0, 5); // 5 Questions batch

    const sessionKey = `${ctx.chat.id}_${ctx.from.id}`;
    ACTIVE_QUIZZES[sessionKey] = {
        questions: selectedQuestions,
        answers: [],
        current_index: 0,
        score: 0
    };

    await sendNextQuestion(ctx, ctx.from.id, ctx.chat.id);
});

// --- INTERACTION & SOLUTIONS ENGINE ---
async function sendNextQuestion(ctx, userId, chatId) {
    const sessionKey = `${chatId}_${userId}`;
    const state = ACTIVE_QUIZZES[sessionKey];

    if (!state || state.current_index >= state.questions.length) {
        return finishQuiz(ctx, userId, chatId);
    }

    const q = state.questions[state.current_index];
    const text = `📝 *Question ${state.current_index + 1}/${state.questions.length}*\n\n${q.question}\n\nA) ${q.option_a}\nB) ${q.option_b}\nC) ${q.option_c}\nD) ${q.option_d}`;

    const keyboard = Markup.inlineKeyboard([
        [
            Markup.button.callback('A', `ans:${userId}:${chatId}:A`),
            Markup.button.callback('B', `ans:${userId}:${chatId}:B`),
            Markup.button.callback('C', `ans:${userId}:${chatId}:C`),
            Markup.button.callback('D', `ans:${userId}:${chatId}:D`)
        ]
    ]);

    await ctx.telegram.sendMessage(chatId, text, { parse_mode: 'Markdown', ...keyboard });
}

bot.action(/^start_topic:(.+)$/, async (ctx) => {
    const topic = ctx.match[1];
    const chatId = ctx.chat.id;
    const userId = ctx.from.id;

    const filePath = path.join(DATA_DIR, `${topic}.json`);
    let questions = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    questions.sort(() => 0.5 - Math.random());
    questions = questions.slice(0, 5);

    const sessionKey = `${chatId}_${userId}`;
    ACTIVE_QUIZZES[sessionKey] = {
        questions: questions,
        answers: [],
        current_index: 0,
        score: 0
    };

    await ctx.deleteMessage();
    await sendNextQuestion(ctx, userId, chatId);
});

bot.action(/^ans:(.+):(.+):(.+)$/, async (ctx) => {
    const targetUserId = parseInt(ctx.match[1]);
    const targetChatId = parseInt(ctx.match[2]);
    const chosenAns = ctx.match[3];

    if (ctx.from.id !== targetUserId) {
        return ctx.answerCbQuery("This quiz session isn't yours! Use /quiz.", { show_alert: true });
    }

    const sessionKey = `${targetChatId}_${targetUserId}`;
    const state = ACTIVE_QUIZZES[sessionKey];
    if (!state) return ctx.answerCbQuery("No active session found.");

    const q = state.questions[state.current_index];
    state.answers.push(chosenAns);

    if (chosenAns === q.answer) {
        state.score++;
    }

    state.current_index++;
    await ctx.deleteMessage();
    await sendNextQuestion(ctx, targetUserId, targetChatId);
});

async function finishQuiz(ctx, userId, chatId) {
    const sessionKey = `${chatId}_${userId}`;
    const state = ACTIVE_QUIZZES[sessionKey];
    if (!state) return;

    const total = state.questions.length;
    const score = state.score;
    const wrong = total - score;
    const pct = ((score / total) * 100).toFixed(2);

    const reportPath = path.join(__dirname, `Report_${userId}.pdf`);
    
    // Generate Report PDF Buffer dynamically via PDFKit
    const doc = new PDFDocument();
    const stream = fs.createWriteStream(reportPath);
    doc.pipe(stream);

    doc.fontSize(22).text("Rudra Quiz System - Performance Report", { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`User ID: ${userId}`);
    doc.text(`Score: ${score}/${total} (${pct}%)`);
    doc.moveDown();

    state.questions.forEach((q, idx) => {
        doc.fontSize(12).text(`Q${idx+1}: ${q.question}`, { bold: true });
        doc.text(`A) ${q.option_a} | B) ${q.option_b} | C) ${q.option_c} | D) ${q.option_d}`);
        doc.text(`Your Ans: ${state.answers[idx]} | Correct Ans: ${q.answer}`);
        doc.text(`Explanation: ${q.explanation}`, { oblique: true });
        doc.moveDown();
    });
    doc.end();

    stream.on('finish', async () => {
        const resultText = `📊 *Quiz Results*\n\n✅ Correct: ${score}\n❌ Wrong: ${wrong}\n📈 Percentage: ${pct}%\n\nDetailed solutions PDF report attached below.`;
        await ctx.telegram.sendMessage(chatId, resultText, { parse_mode: 'Markdown' });
        
        await ctx.telegram.sendDocument(chatId, { source: reportPath }, { caption: "📜 Download Complete Quiz Evaluation Report" });
        fs.unlinkSync(reportPath); // Clean memory storage footprint
    });

    delete ACTIVE_QUIZZES[sessionKey];
}

// Fallback dynamic commands handling
bot.command('leaderboard', (ctx) => isGroup(ctx) ? ctx.reply("🏆 Leaderboard metrics logged under Railway active thread profiles.") : null);
bot.command('result', (ctx) => isGroup(ctx) ? ctx.reply("Finish an ongoing quiz module to automatically generate analytical evaluation sheets.") : null);

// --- DUMMY HTTP SERVER FOR RAILWAY PORT CHECK ---
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Rudra Telegram Quiz Bot Engine Active & Running\n');
}).listen(PORT, () => {
    console.log(`Web monitoring container bound to port ${PORT}`);
    
    // Launch Telegram Long Polling after Web Binding is up
    bot.launch();
    console.log("Rudra Quiz Bot Engine fully initiated.");
});

// Graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
