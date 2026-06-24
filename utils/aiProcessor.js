const axios = require('axios');
const logger = require('../logger');
const config = require('../config');

const queryRudraAI = async (prompt) => {
  try {
    const encodedPrompt = encodeURIComponent(prompt);
    const response = await axios.get(
      `${config.api.aiUrl}?message=${encodedPrompt}`,
      { timeout: config.api.timeout }
    );
    logger.info('AI query successful');
    return response.data;
  } catch (error) {
    logger.error('AI API Error', { error: error.message });
    return null;
  }
};

const generateQuizQuestions = async (content) => {
  try {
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
Content: ${content.substring(0, 4000)}`;

    const aiResponse = await queryRudraAI(aiPrompt);
    if (!aiResponse) {
      throw new Error('AI API failed to generate questions');
    }

    let cleanJsonStr = aiResponse.toString().replace(/```json/g, '').replace(/```/g, '').trim();
    const questions = JSON.parse(cleanJsonStr);
    logger.info('Questions generated', { count: questions.length });
    return questions;
  } catch (error) {
    logger.error('Question generation failed', { error: error.message });
    throw error;
  }
};

module.exports = {
  queryRudraAI,
  generateQuizQuestions,
};