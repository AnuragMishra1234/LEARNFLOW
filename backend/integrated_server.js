const express = require('express');
const cors = require('cors');
const multer = require('multer');
const axios = require('axios');
const cheerio = require('cheerio');
const pdf = require('pdf-parse');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const port = 8000;

app.use(cors());
app.use(express.json());

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

const upload = multer({ storage: multer.memoryStorage() });

let studyContext = "";

app.get('/', (req, res) => res.send('AI Study Server (Gemini Edition) is active.'));

// 1. Process PDF
app.post('/upload', upload.single('pdf'), async (req, res) => {
    try {
        if (!req.file) throw new Error('No file uploaded');
        const data = await pdf(req.file.buffer);
        studyContext = data.text;
        console.log('PDF Indexed. Length:', studyContext.length);
        res.json({ success: true, message: `PDF processed (${studyContext.length} chars).` });
    } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 2. Process URL/YouTube
app.post('/process-url', async (req, res) => {
    const { url, type } = req.body;
    try {
        let text = "";
        if (type === 'youtube') {
            text = `This is study context for ${url}. In a production app, I would scrape the transcript, but for now, I will use Gemini to analyze your intent.`;
        } else {
            const response = await axios.get(url, { timeout: 5000 });
            const $ = cheerio.load(response.data);
            $('script, style, nav, footer').remove();
            text = $('body').text().replace(/\s\s+/g, ' ').trim();
        }
        studyContext = text;
        res.json({ success: true, message: 'Source content processed.' });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Failed to fetch URL content.' });
    }
});

// 3. Generate Course Structure
app.post('/generate-lesson', async (req, res) => {
    try {
        if (!studyContext) throw new Error('No content indexed. Upload a PDF first.');

        const prompt = `
            You are an expert tutor. Based on the following study materials, create a comprehensive, structured course.
            
            MATERIALS:
            "${studyContext.substring(0, 30000)}"

            OUTPUT FORMAT:
            You must output ONLY valid JSON. 
            The JSON structure must be:
            {
                "title": "Course Title",
                "description": "Short overview",
                "chapters": [
                    {
                        "title": "Chapter 1",
                        "description": "Objective",
                        "lessons": [
                            { 
                                "title": "Lesson title", 
                                "content": "Full lesson text (minimum 300 words)",
                                "summary": "One sentence summary",
                                "keyPoints": ["Key point 1", "Key point 2"]
                            }
                        ]
                    }
                ]
            }
        `;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        
        if (!jsonMatch) throw new Error('AI failed to generate valid JSON structure');
        
        const courseData = JSON.parse(jsonMatch[0]);
        res.json({ success: true, data: courseData });
    } catch (error) {
        console.error('Generation error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// 4. Ask Tutor (RAG-like)
app.post('/ask-tutor', async (req, res) => {
    const { question } = req.body;
    try {
        if (!studyContext) throw new Error('No study context available.');

        const prompt = `
            Study Material: "${studyContext.substring(0, 20000)}"
            
            Question: "${question}"
            
            Answer the question accurately based on the study material provided. If the answer is not in the material, use your general knowledge but mention it is supplementary. Keep the tone helpful and academic.
        `;

        const result = await model.generateContent(prompt);
        res.json({ success: true, answer: result.response.text() });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 5. Generate Quiz
app.post('/generate-quiz', async (req, res) => {
    try {
        if (!studyContext) throw new Error('No content to generate quiz from.');

        const prompt = `
            Based on this material: "${studyContext.substring(0, 15000)}"
            Create 5 distinct multiple-choice questions.
            
            OUTPUT ONLY VALID JSON:
            {
                "questions": [
                    {
                        "question": "What is...?",
                        "options": ["Option A", "Option B", "Option C", "Option D"],
                        "correctIndex": 0,
                        "explanation": "Why this is correct."
                    }
                ]
            }
        `;

        const result = await model.generateContent(prompt);
        const jsonMatch = result.response.text().match(/\{[\s\S]*\}/);
        const quizData = JSON.parse(jsonMatch[0]);
        
        res.json({ success: true, data: quizData });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.listen(port, () => console.log(`🚀 RELIABLE AI Server (Gemini) running on port ${port}`));

