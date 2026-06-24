# Rudra Quiz Telegram Bot

A production-ready Telegram bot for creating and managing quizzes with PDF processing and AI-powered question generation.

## Features

✨ **PDF Processing**: Upload PDF books and automatically extract text
🤖 **AI Integration**: Uses Rudra AI to generate high-quality quiz questions
📝 **Dynamic Quiz Generation**: Creates MCQ, True/False, and Fill in the blanks
📊 **Performance Reports**: Generates detailed PDF reports with scores and explanations
👥 **Group Support**: Works seamlessly in Telegram groups
⚡ **Railway Deployment**: Optimized for Railway platform deployment

## Setup Instructions

### 1. Create Telegram Bot
- Talk to [@BotFather](https://t.me/BotFather) on Telegram
- Create a new bot and copy your BOT_TOKEN
- Get your numeric Chat ID (use [@userinfobot](https://t.me/userinfobot))

### 2. Local Development

```bash
# Install dependencies
npm install

# Create .env file
echo "BOT_TOKEN=your_token_here" > .env
echo "ADMIN_ID=your_chat_id_here" >> .env

# Start bot
npm start
```

### 3. Railway Deployment

1. Push this repository to GitHub
2. Go to [Railway.app](https://railway.app)
3. Create a new project and connect your GitHub repo
4. Set environment variables in Railway dashboard:
   - `BOT_TOKEN` = Your Telegram bot token
   - `ADMIN_ID` = Your numeric Telegram Chat ID
5. Deploy automatically!

## Bot Commands

### Admin Commands (Private Chat)
- `/start` - Verify admin access and instructions
- Upload PDF files - Automatically generates questions

### Group Commands
- `/quiz` or `/topicquiz` - Choose a topic and start quiz
- `/randomquiz` - Start quiz with random questions
- `/leaderboard` - View leaderboard metrics
- `/result` - Get quiz result and PDF report

## File Structure

```
.
├── package.json          # Dependencies
├── index.js             # Main bot code
├── .env                 # Environment variables
├── .gitignore           # Git ignore rules
├── data/                # Auto-generated quiz data
│   └── *.json           # Topic-wise questions
└── Report_*.pdf         # Generated reports (temp)
```

## API Integration

The bot uses the Rudra Gemini API for question generation:
```
https://rudra-6gemini-api.rudrasingh221204.workers.dev/chat
```

## Dependencies

- **telegraf**: ^4.16.3 - Telegram bot framework
- **axios**: ^1.6.8 - HTTP client
- **pdf-parse**: ^1.1.1 - PDF text extraction
- **pdfkit**: ^0.15.0 - PDF generation

## Error Handling

✅ Unauthorized access prevention
✅ PDF validation
✅ AI API fallback handling
✅ Session management
✅ File cleanup

## Security Notes

⚠️ Keep BOT_TOKEN and ADMIN_ID private
⚠️ Only admins can upload PDFs
⚠️ Quiz sessions are user-specific
⚠️ Reports auto-delete after sending

## Troubleshooting

### Bot not responding
- Verify BOT_TOKEN is correct
- Check Railway logs for errors
- Ensure bot has proper permissions

### PDF Processing fails
- Ensure PDF is text-readable (not image-based)
- Check AI API availability
- Verify PDF size is reasonable

### No questions generated
- Upload a PDF with adequate text (>100 chars)
- Check AI API response in Railway logs
- Verify content format matches expected schema

## License

Open source - Use freely for educational purposes

## Support

For issues or improvements, create a GitHub issue or PR.
