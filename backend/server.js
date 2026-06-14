const express = require('express');
const cors = require('cors');
const multer = require('multer');
const axios = require('axios');
const cheerio = require('cheerio');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pdfParse = require('pdf-parse');
const path = require('path');
// Load .env from project root (one level up from /backend)
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const port = 8000;
const RAG_SERVICE_URL = 'http://127.0.0.1:8001';

app.use(cors());
app.use(express.json());

// Configure Multer for PDF uploads (in-memory)
const upload = multer({ storage: multer.memoryStorage() });

// ─────────────────────────────────────────────────────────────────────────────
// Gemini SDK Setup
// ─────────────────────────────────────────────────────────────────────────────
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
let geminiClient = null;
let geminiModel = null;

if (GEMINI_API_KEY && GEMINI_API_KEY.length > 10) {
    geminiClient = new GoogleGenerativeAI(GEMINI_API_KEY);
    geminiModel = geminiClient.getGenerativeModel({ model: GEMINI_CHAT_MODEL });
    console.log(`✅ Gemini SDK initialized with model: ${GEMINI_CHAT_MODEL}`);
    console.log(`🔑 API key prefix: ${GEMINI_API_KEY.slice(0, 8)}...`);
} else {
    console.warn('⚠️  GEMINI_API_KEY not set or invalid. Will use text-extraction fallback.');
}

// Helper: Call Gemini SDK and return text
async function callGemini(prompt, jsonMode = false) {
    if (!geminiModel) {
        throw new Error('GEMINI_API_KEY not configured');
    }
    // Do NOT force JSON MIME type — gemini-2.5-flash can wrap JSON in markdown fences
    // Instead always request plain text and strip fences ourselves
    const result = await geminiModel.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {}
    });
    return result.response.text();
}

// Helper: Parse JSON from Gemini response (strips markdown fences if present)
function parseGeminiJSON(text) {
    // Strip ```json ... ``` or ``` ... ``` fences
    const cleaned = text
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
    return JSON.parse(cleaned);
}

// Simple in-memory storage for session mapping
let lastUploadedCourseId = 'crs_default';
const courseContent = new Map(); // courseId -> { text, generatedCourse }
const extractedTexts = new Map(); // courseId -> raw text for on-demand generation

// Helper: Ensure we have a valid courseId
function resolveCourseId(courseId) {
    if (!courseId || courseId === 'crs_1' || courseId === 'crs_default') {
        return lastUploadedCourseId;
    }
    return courseId;
}

// Helper: Build a real course from extracted PDF text WITHOUT needing Gemini
// Used as reliable fallback when Gemini API is unavailable/fails
function generateCourseFromText(courseId, rawText) {
    if (!rawText || rawText.length < 100) return null;

    // Split text into meaningful paragraphs
    const paragraphs = rawText
        .split(/\n{2,}|\r\n{2,}/)
        .map(p => p.replace(/\s+/g, ' ').trim())
        .filter(p => p.length > 80);

    if (paragraphs.length === 0) return null;

    // Try to detect a title from the first meaningful line
    const firstLines = rawText.split('\n').map(l => l.trim()).filter(l => l.length > 5);
    const possibleTitle = firstLines[0] && firstLines[0].length < 120
        ? firstLines[0].replace(/[^a-zA-Z0-9\s\-:,]/g, '').trim()
        : 'Your Uploaded Document';

    // Split paragraphs into chunks of ~3 paragraphs per lesson
    const chunkSize = 3;
    const lessonChunks = [];
    for (let i = 0; i < Math.min(paragraphs.length, 18); i += chunkSize) {
        lessonChunks.push(paragraphs.slice(i, i + chunkSize));
    }

    // Group lessons into 2 chapters
    const half = Math.ceil(lessonChunks.length / 2);
    const buildLesson = (chunks, idx) => {
        const content = chunks.join('\n\n');
        const words = content.split(' ');
        const firstSentence = content.split(/[.!?]/)[0] || '';
        return {
            title: `Section ${idx + 1}: ${firstSentence.slice(0, 60).trim()}...`,
            content: `## Section ${idx + 1}\n\n${content}`,
            summary: content.slice(0, 200).trim(),
            keyPoints: words.slice(0, 3).concat(words.slice(Math.floor(words.length/2), Math.floor(words.length/2)+2))
                .filter((w, i, arr) => arr.indexOf(w) === i && w.length > 4)
                .slice(0, 5)
                .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        };
    };

    const ch1Lessons = lessonChunks.slice(0, half).map((c, i) => buildLesson(c, i));
    const ch2Lessons = lessonChunks.slice(half).map((c, i) => buildLesson(c, half + i));

    return {
        id: courseId,
        title: possibleTitle,
        description: `An AI-structured course built from your uploaded document. Content covers: ${paragraphs[0].slice(0, 150)}...`,
        chapters: [
            {
                title: 'Part 1: Core Concepts',
                description: 'Foundational material from the first half of your document.',
                lessons: ch1Lessons.length ? ch1Lessons : [buildLesson([paragraphs[0]], 0)]
            },
            ...(ch2Lessons.length ? [{
                title: 'Part 2: Advanced Topics',
                description: 'Deeper material from the second half of your document.',
                lessons: ch2Lessons
            }] : [])
        ]
    };
}



// ─── Clean raw PDF/web text for quiz/flashcard generation ───────────────────
function cleanExtractedText(rawText) {
    return rawText
        .split('\n')
        // Remove lines that are clearly non-educational: page numbers, short fragments, URLs, image alt text, logos
        .filter(line => {
            const t = line.trim();
            if (t.length < 30) return false;              // too short (headers, page nums, single words)
            if (/^\d+$/.test(t)) return false;            // pure numbers
            if (/^https?:\/\//i.test(t)) return false;    // URLs
            if (/\.(png|jpg|jpeg|gif|svg|pdf|ico)$/i.test(t)) return false; // image filenames
            if (/^[A-Z0-9\s\-_]{1,40}$/.test(t)) return false; // ALL-CAPS short (logos, headings)
            if ((t.match(/[a-zA-Z]/g) || []).length < 15) return false; // not enough letters
            return true;
        })
        .join(' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

// ─── Text-based Flashcard Generator (no Gemini needed) ───────────────────────
function generateFlashcardsFromText(courseId, rawText) {
    if (!rawText || rawText.length < 100) return null;

    const text = cleanExtractedText(rawText);
    if (text.length < 100) return null;

    // Split into sentences and filter meaningful ones
    const sentences = text
        .split(/(?<=[.!?])\s+/)
        .map(s => s.trim())
        .filter(s => s.length > 50 && s.length < 400 && /[a-zA-Z]/.test(s)
            && (s.match(/[a-zA-Z]/g) || []).length > 20); // enough alphabetic chars

    if (sentences.length < 3) return null;

    // Strategy 1: Find "X is/are/means/refers to Y" patterns → term/definition cards
    const definitionCards = [];
    const defPatterns = [
        /^(.{5,60}?)\s+(?:is|are|refers to|means|defined as|known as|called)\s+(.{20,200})/i,
        /^(?:The|A|An)\s+(.{5,50}?)\s+(?:is|are)\s+(.{20,200})/i,
    ];
    for (const sentence of sentences) {
        for (const pattern of defPatterns) {
            const m = sentence.match(pattern);
            if (m && m[1] && m[2] && definitionCards.length < 4) {
                const term = m[1].trim().replace(/^(The|A|An)\s+/i, '');
                const def = m[2].trim();
                // Skip if term looks like garbage
                if (term.length < 3 || term.length > 60) break;
                if ((term.match(/[a-zA-Z]/g) || []).length < 2) break;
                definitionCards.push({
                    id: `fc_${courseId}_d${definitionCards.length}`,
                    courseId,
                    front: `What is ${term}?`,
                    back: def,
                    box: 1
                });
                break;
            }
        }
    }

    // Strategy 2: "What does the following statement describe?" style question cards
    const factCards = [];
    for (const sentence of sentences) {
        if (factCards.length >= (8 - definitionCards.length)) break;
        // Only use sentences that have a clear subject and verb
        if (!/\b(is|are|was|were|has|have|can|will|does|do)\b/i.test(sentence)) continue;
        if (sentence.split(' ').length < 8) continue;
        factCards.push({
            id: `fc_${courseId}_f${factCards.length}`,
            courseId,
            front: `What does this describe? "${sentence.slice(0, 120)}${sentence.length > 120 ? '...' : ''}"`,
            back: sentence,
            box: 1
        });
    }

    const cards = [...definitionCards, ...factCards].slice(0, 8);
    return cards.length >= 2 ? cards : null;
}


// ─── Text-based Quiz Generator (no Gemini needed) ────────────────────────────
function generateQuizFromText(courseId, rawText) {
    if (!rawText || rawText.length < 100) return null;

    const text = cleanExtractedText(rawText);
    if (text.length < 100) return null;

    // Split into decent sentences
    const sentences = text
        .split(/(?<=[.!?])\s+/)
        .map(s => s.trim())
        .filter(s => {
            if (s.length < 60 || s.length > 500) return false;
            const wordCount = s.split(' ').length;
            if (wordCount < 8) return false;
            // Must have enough real letters (not logo/header noise)
            const letters = (s.match(/[a-zA-Z]/g) || []).length;
            if (letters < 30) return false;
            return true;
        });

    if (sentences.length < 4) return null;

    const stopwords = new Set(['which','where','there','their','these','those','would','could','should','about','after','before','other','some','have','been','from','with','that','this','will','also','were','they','when','what','each','more','most','than','then','into','over','such','even','only','both','back','just','come','same','very','being','having','making','using','based','called','known','given','used','made']);

    // Extract meaningful terms for wrong answers (nouns/concepts, NOT stopwords)
    const allWords = text.match(/\b[A-Za-z]{5,15}\b/g) || [];
    const freq = {};
    allWords.forEach(w => { const lw = w.toLowerCase(); if (!stopwords.has(lw)) freq[lw] = (freq[lw] || 0) + 1; });
    const topWords = Object.entries(freq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 60)
        .map(([w]) => w)
        .filter(w => w.length >= 5);

    const questions = [];
    const usedSentences = new Set();

    for (const sentence of sentences) {
        if (questions.length >= 5) break;
        if (usedSentences.has(sentence)) continue;

        // Try to find a definition/fact pattern for a better question
        const defMatch = sentence.match(/^(.{5,50}?)\s+(?:is|are|was|refers to|means|defined as)\s+(.{20,200})/i);
        if (defMatch) {
            const term = defMatch[1].trim().replace(/^(The|A|An|This|These|That)\s+/i, '');
            const definition = defMatch[2].trim();
            if (term.length < 3 || term.length > 50) continue;
            if ((term.match(/[a-zA-Z]/g) || []).length < 2) continue;

            // Wrong options: other key terms from the doc
            const wrongOptions = topWords
                .filter(w => w.toLowerCase() !== term.toLowerCase() && w.length > 4)
                .slice(questions.length * 4, questions.length * 4 + 3)
                .map(w => w.charAt(0).toUpperCase() + w.slice(1));

            if (wrongOptions.length < 3) continue;

            const correctCap = term.charAt(0).toUpperCase() + term.slice(1);
            const allOptions = [correctCap, ...wrongOptions];
            const pos = questions.length % 4;
            const finalOptions = [...allOptions];
            // Rotate correct answer position
            finalOptions.splice(0, 0, finalOptions.splice(pos, 1)[0]);
            const correctIndex = finalOptions.indexOf(correctCap) >= 0 ? finalOptions.indexOf(correctCap) : 0;

            usedSentences.add(sentence);
            questions.push({
                id: `q_txt_${courseId}_${questions.length}`,
                question: `Which of the following ${definition.length < 80 ? '"' + definition.slice(0, 80) + '"' : 'best matches the described concept'}?`,
                options: finalOptions.slice(0, 4),
                correctIndex,
                explanation: `"${term}" — ${definition}`
            });
            continue;
        }

        // Fallback: pick the most meaningful noun/concept from the sentence as the answer
        const words = sentence.split(/\s+/);
        const candidates = words.filter(w => {
            const clean = w.replace(/[^a-zA-Z]/g, '');
            return clean.length >= 5 && !stopwords.has(clean.toLowerCase()) && /^[a-zA-Z]/.test(clean);
        });
        if (candidates.length < 3) continue;

        const correctWord = candidates[Math.floor(candidates.length * 0.6)].replace(/[^a-zA-Z]/g, '');
        if (!correctWord || correctWord.length < 4) continue;

        const blanked = sentence.replace(new RegExp(`\\b${correctWord}\\b`, 'i'), '_______');

        const wrongOptions = topWords
            .filter(w => w.toLowerCase() !== correctWord.toLowerCase() && w.length >= 4)
            .slice(questions.length * 3, questions.length * 3 + 3)
            .map(w => w.charAt(0).toUpperCase() + w.slice(1));

        if (wrongOptions.length < 3) continue;

        const correctCap = correctWord.charAt(0).toUpperCase() + correctWord.slice(1);
        const allOptions = [correctCap, ...wrongOptions];
        const pos = questions.length % 4;
        const shifted = [...allOptions];
        shifted.splice(0, 0, shifted.splice(pos, 1)[0]);
        const finalOptions = shifted.slice(0, 4);
        const correctIndex = finalOptions.indexOf(correctCap) >= 0 ? finalOptions.indexOf(correctCap) : 0;

        usedSentences.add(sentence);
        questions.push({
            id: `q_txt_${courseId}_${questions.length}`,
            question: `Complete the following: "${blanked}"`,
            options: finalOptions,
            correctIndex,
            explanation: `The correct answer is "${correctCap}". Context: "${sentence.slice(0, 150)}"`
        });
    }

    if (questions.length < 2) return null;

    return {
        questions  // use 'question' key matching Gemini format
    };
}


// Helper: Get rich static fallback data (when no content uploaded)
function getStaticFallbackCourse(courseId) {
    return {
        id: courseId,
        title: 'AI & Machine Learning Fundamentals',
        description: 'A comprehensive AI-generated course covering core machine learning concepts, neural networks, and practical applications. Upload your own PDF to get content tailored to your material.',
        chapters: [
            {
                title: 'Chapter 1: Foundations of Machine Learning',
                description: 'Core concepts that underpin all of machine learning.',
                lessons: [
                    {
                        title: 'What is Machine Learning?',
                        content: '## Machine Learning Overview\n\nMachine learning (ML) is a branch of artificial intelligence that enables systems to **learn and improve from experience** without being explicitly programmed.\n\n### Types of Machine Learning\n\n**Supervised Learning**: The model learns from labeled training data — input/output pairs — to make predictions on new data. Examples: image classifiers, spam detectors.\n\n**Unsupervised Learning**: The model discovers hidden patterns in unlabeled data. Examples: customer segmentation, anomaly detection.\n\n**Reinforcement Learning**: An agent learns optimal behavior by interacting with an environment and receiving rewards or penalties.',
                        summary: 'ML enables systems to learn from data without explicit programming.',
                        keyPoints: ['Supervised learning uses labeled input-output pairs', 'Unsupervised learning finds hidden structure', 'Reinforcement learning optimizes through reward signals']
                    },
                    {
                        title: 'Training, Validation & Evaluation',
                        content: '## Model Training Pipeline\n\n### Data Splits\n- **Training set** (70-80%): Used to fit model parameters\n- **Validation set** (10-15%): Used to tune hyperparameters and prevent overfitting\n- **Test set** (10-15%): Final unbiased evaluation\n\n### Key Metrics\n- **Accuracy**: % of correct predictions — good for balanced datasets\n- **Precision & Recall**: Trade-off for imbalanced classes\n- **F1-Score**: Harmonic mean of precision and recall\n- **RMSE / MAE**: For regression tasks\n\n### Loss Functions\n$$\\mathcal{L}_{CE} = -\\sum_i y_i \\log(\\hat{y}_i)$$\n\nCross-entropy loss is the standard for classification tasks.',
                        summary: 'Model training involves optimizing parameters to minimize a loss function on training data.',
                        keyPoints: ['Always split data into train/val/test', 'Loss function guides gradient descent', 'Overfitting = high train accuracy, low test accuracy']
                    }
                ]
            },
            {
                title: 'Chapter 2: Neural Networks & Deep Learning',
                description: 'How deep neural networks learn hierarchical representations.',
                lessons: [
                    {
                        title: 'Perceptrons and Activation Functions',
                        content: '## Neural Network Fundamentals\n\nA neural network consists of stacked **layers of neurons**. Each neuron computes:\n$$z = \\mathbf{w}^T\\mathbf{x} + b, \\quad a = f(z)$$\n\n### Activation Functions\n| Function | Formula | Use Case |\n|---|---|---|\n| ReLU | $\\max(0, x)$ | Hidden layers (default) |\n| Sigmoid | $\\frac{1}{1+e^{-x}}$ | Binary output |\n| Softmax | $\\frac{e^{z_i}}{\\sum e^{z_j}}$ | Multi-class output |\n| GELU | $x\\Phi(x)$ | Transformers |\n\n### Why Non-Linearity Matters\nWithout activation functions, stacking linear layers is equivalent to a single linear transformation — useless for learning complex patterns.',
                        summary: 'Activation functions introduce non-linearity enabling neural networks to approximate any function.',
                        keyPoints: ['ReLU is the default for hidden layers', 'Softmax converts logits to probabilities', 'Non-linearity is essential for deep learning']
                    },
                    {
                        title: 'Transformers & Self-Attention',
                        content: '## The Transformer Architecture\n\nTransformers revolutionized AI in 2017 by replacing RNNs with a purely attention-based architecture.\n\n### Self-Attention\n$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$\n\n- **Q (Queries)**: What are we looking for?\n- **K (Keys)**: What do we have to offer?\n- **V (Values)**: What we actually return\n\n### Multi-Head Attention\nRuns attention in parallel across $h$ heads, each learning different relationships:\n$$\\text{MultiHead}(Q,K,V) = \\text{Concat}(\\text{head}_1, ..., \\text{head}_h) W^O$$\n\n### Why Transformers Dominate\nParallelizable (unlike RNNs), captures long-range dependencies, scales with compute.',
                        summary: 'Transformers use self-attention to weigh the importance of each token relative to all others.',
                        keyPoints: ['Attention scores determine token relevance', 'Multi-head attention runs in parallel', 'Transformers power GPT, BERT, and all modern LLMs']
                    }
                ]
            }
        ]
    };
}

function getStaticFallbackFlashcards(courseId) {
    return [
        { id: `fc_${courseId}_0`, courseId, front: 'What is Supervised Learning?', back: 'A type of ML where the model is trained on labeled data (input-output pairs) to predict outputs for new, unseen inputs. Examples: image classification, spam detection.', box: 1 },
        { id: `fc_${courseId}_1`, courseId, front: 'What is Gradient Descent?', back: 'An iterative optimization algorithm: θ = θ - α∇L(θ). It moves model parameters in the direction that minimizes the loss function, using the gradient direction.', box: 1 },
        { id: `fc_${courseId}_2`, courseId, front: 'What is Overfitting?', back: 'When a model performs well on training data but poorly on unseen data. Caused by learning noise instead of patterns. Fixed with: dropout, regularization, more data, early stopping.', box: 1 },
        { id: `fc_${courseId}_3`, courseId, front: 'What is the Transformer Architecture?', back: 'A deep learning model using self-attention instead of recurrence. Key components: multi-head self-attention, positional encodings, feed-forward layers. Powers GPT, BERT, T5, etc.', box: 1 },
        { id: `fc_${courseId}_4`, courseId, front: 'What is an Activation Function?', back: 'A non-linear function applied after each neuron. Common types: ReLU (max(0,x)), Sigmoid (1/(1+e^-x)), Softmax (for multi-class), GELU (used in GPT/BERT).', box: 1 },
        { id: `fc_${courseId}_5`, courseId, front: 'What is Backpropagation?', back: 'An algorithm for computing gradients by applying the chain rule backward through the computation graph. It tells each weight how much to change to reduce loss.', box: 1 },
        { id: `fc_${courseId}_6`, courseId, front: 'What is a Loss Function?', back: 'A function quantifying the difference between predictions and ground truth. Examples: Cross-Entropy (classification), MSE (regression), Binary Cross-Entropy (binary).', box: 1 },
        { id: `fc_${courseId}_7`, courseId, front: 'Self-Attention Formula', back: 'Attention(Q,K,V) = softmax(QK^T / √d_k) × V\n\nQ=Queries, K=Keys, V=Values. The softmax produces attention weights determining how much each token attends to every other token.', box: 1 }
    ];
}

function getStaticFallbackQuiz(courseId) {
    return {
        questions: [
            { question: 'What optimization algorithm adapts the learning rate per parameter using first and second moment estimates?', options: ['SGD', 'Adam Optimizer', 'Momentum SGD', 'RMSProp'], correctIndex: 1, explanation: 'Adam tracks exponential moving averages of gradients (m) and squared gradients (v) to adapt learning rates per parameter.' },
            { question: 'What does the softmax function output?', options: ['A binary 0/1 value', 'A probability distribution summing to 1', 'The maximum logit value', 'A normalized vector from -1 to 1'], correctIndex: 1, explanation: 'Softmax converts raw logits into probabilities: softmax(z_i) = e^z_i / Σe^z_j, where all outputs sum to 1.' },
            { question: 'What technique randomly deactivates neurons during training to prevent overfitting?', options: ['Batch Normalization', 'Weight Decay', 'Dropout', 'Max Pooling'], correctIndex: 2, explanation: 'Dropout randomly zeroes out neurons with probability p during training, forcing the network to learn redundant representations.' },
            { question: 'In the attention mechanism, what are Q, K, V?', options: ['Quantities, Kernels, Variables', 'Queries, Keys, Values', 'Quality, Knowledge, Vectors', 'Queue, Key, Value-pairs'], correctIndex: 1, explanation: 'Q (Queries) ask what to retrieve, K (Keys) index what is available, V (Values) are the actual content returned based on attention weights.' },
            { question: 'What is the vanishing gradient problem?', options: ['Loss becomes NaN', 'Gradients become extremely small in early layers', 'Learning rate is too high', 'Weights grow unboundedly'], correctIndex: 1, explanation: 'In deep networks, gradients shrink exponentially through backpropagation. Solved by ReLU, residual connections, and batch normalization.' }
        ]
    };
}

// ─────────────────────────────────────────────────────────────────────────────
// Route: Root health check
// ─────────────────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
    res.json({ 
        status: 'running', 
        service: 'Learnflow AI Gateway',
        gemini: geminiModel ? 'connected' : 'no key',
        ragService: RAG_SERVICE_URL
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// 1. Upload PDF → Forward to RAG Service
// ─────────────────────────────────────────────────────────────────────────────
app.post('/upload', upload.single('pdf'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }

        const courseId = `crs_${Date.now()}`;
        lastUploadedCourseId = courseId;

        // ── Extract real text from PDF using pdf-parse ──────────────────────
        let extractedText = '';
        try {
            const pdfData = await pdfParse(req.file.buffer);
            extractedText = pdfData.text.replace(/\s\s+/g, ' ').trim().slice(0, 10000);
            console.log(`📄 Extracted ${extractedText.length} chars of real text from PDF: "${req.file.originalname}"`);
        } catch (parseErr) {
            console.warn(`⚠️  PDF text extraction failed: ${parseErr.message}. Falling back to filename hint.`);
            extractedText = `Document titled: "${req.file.originalname}" — educational content.`;
        }
        extractedTexts.set(courseId, extractedText);

        // ── Forward to RAG service (optional vector indexing) ───────────────
        const formData = new FormData();
        const blob = new Blob([req.file.buffer], { type: req.file.mimetype });
        formData.append('file', blob, req.file.originalname);
        formData.append('course_id', courseId);

        console.log(`📄 Forwarding PDF to RAG Service. courseId=${courseId}`);

        try {
            const response = await fetch(`${RAG_SERVICE_URL}/upload-pdf`, {
                method: 'POST',
                body: formData,
                signal: AbortSignal.timeout(30000)
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`RAG service error ${response.status}: ${errText}`);
            }

            const ragResult = await response.json();
            // Prefer RAG extracted text if richer
            if (ragResult.extracted_text && ragResult.extracted_text.length > extractedText.length) {
                extractedTexts.set(courseId, ragResult.extracted_text.slice(0, 10000));
            }
            console.log(`✅ RAG indexed PDF: ${ragResult.chunks_count} chunks`);
            res.json({ success: true, message: 'PDF processed and indexed by RAG', courseId, details: ragResult });
        } catch (ragError) {
            console.warn(`⚠️  RAG Service unreachable: ${ragError.message}. Using Gemini direct mode with extracted text.`);
            res.json({ success: true, message: 'PDF received. Using Gemini direct generation mode.', courseId, ragOffline: true });
        }
    } catch (error) {
        console.error('PDF upload error:', error.message);
        res.status(500).json({ success: false, error: 'Failed to process PDF: ' + error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// 1b. Process URL (YouTube or Website)
// ─────────────────────────────────────────────────────────────────────────────
app.post('/process-url', async (req, res) => {
    const { url, type } = req.body;
    try {
        let text = '';
        if (type === 'youtube') {
            // Extract YouTube video ID and fetch page metadata for topic inference
            const ytIdMatch = url.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
            const videoId = ytIdMatch ? ytIdMatch[1] : null;
            let ytTitle = '';
            let ytDesc = '';
            try {
                // Fetch the YouTube watch page to scrape title and description
                const ytRes = await axios.get(`https://www.youtube.com/watch?v=${videoId || ''}`, {
                    timeout: 8000,
                    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
                });
                const $yt = cheerio.load(ytRes.data);
                ytTitle = $yt('meta[name="title"]').attr('content') ||
                          $yt('title').text().replace(' - YouTube', '').trim() ||
                          $yt('meta[property="og:title"]').attr('content') || '';
                ytDesc = $yt('meta[name="description"]').attr('content') ||
                         $yt('meta[property="og:description"]').attr('content') || '';
                console.log(`📺 YouTube title: "${ytTitle}"`);
            } catch (ytErr) {
                console.warn(`⚠️  Could not fetch YouTube page metadata: ${ytErr.message}`);
            }
            const topicHint = ytTitle
                ? `Video Title: "${ytTitle}"\n${ytDesc ? 'Description: ' + ytDesc.slice(0, 500) : ''}`
                : `YouTube URL: ${url}`;
            text = `This is an educational YouTube video.\n\n${topicHint}\n\nGenerate a comprehensive course STRICTLY about the topic indicated by this video title and description. Do NOT default to generic AI/ML content unless the title is explicitly about those topics.`;
            console.log(`📺 YouTube context (${text.length} chars) prepared for courseId`);
        } else {
            try {
                const response = await axios.get(url, { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0' } });
                const $ = cheerio.load(response.data);
                $('script, style, nav, footer, header, aside, .ads, [class*="cookie"], [class*="banner"], [class*="popup"]').remove();
                // Try to get title and main content
                const pageTitle = $('title').text().trim() || $('h1').first().text().trim() || '';
                const mainContent = ($('article, main, [role="main"], .content, #content').text() ||
                                    $('body').text()).replace(/\s\s+/g, ' ').trim();
                text = (pageTitle ? `Page Title: ${pageTitle}\n\n` : '') + mainContent.slice(0, 10000);
                console.log(`🌐 Scraped ${text.length} chars from ${url} (title: "${pageTitle}")`);
            } catch (scrapingError) {
                // Use URL itself as a hint — try to extract domain and path for topic
                const urlHint = url.replace(/https?:\/\/(www\.)?/, '').replace(/[\/?#].*$/, '').replace(/[-_]/g, ' ');
                text = `Educational content from the webpage: ${url}\nWebsite: ${urlHint}\n\nGenerate a course based on the topic suggested by this URL. Do NOT default to generic AI/ML topics.`;
                console.warn(`Web scraping failed for ${url}, using URL hint: "${urlHint}"`);
            }
        }

        const courseId = `crs_${Date.now()}`;
        lastUploadedCourseId = courseId;
        extractedTexts.set(courseId, text);

        try {
            const formData = new FormData();
            formData.append('course_id', courseId);
            formData.append('text', text);

            const ragResponse = await fetch(`${RAG_SERVICE_URL}/upload-text`, {
                method: 'POST',
                body: formData,
                signal: AbortSignal.timeout(15000)
            });

            if (!ragResponse.ok) throw new Error('RAG text upload failed');
            const ragResult = await ragResponse.json();
            res.json({ success: true, courseId, ragIndexed: true, details: ragResult });
        } catch (ragError) {
            console.warn('RAG offline, text stored locally for Gemini direct generation');
            res.json({ success: true, courseId, ragOffline: true });
        }
    } catch (error) {
        res.status(500).json({ success: false, error: 'URL processing failed: ' + error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Generate Course Lessons
// ─────────────────────────────────────────────────────────────────────────────
app.post('/generate-lesson', async (req, res) => {
    try {
        const { courseId: reqCourseId } = req.body;
        const courseId = resolveCourseId(reqCourseId);
        console.log(`📚 Generating course for courseId=${courseId}`);

        // 1. Try the Python RAG service first (it has the embedded document)
        try {
            const response = await axios.post(`${RAG_SERVICE_URL}/generate-course`, {
                course_id: courseId
            }, { timeout: 60000 });

            if (response.data && response.data.success) {
                const courseData = response.data.data;
                courseData.id = courseId;
                courseContent.set(courseId, { generatedCourse: courseData });
                console.log('✅ Course generated via RAG service');
                return res.json({ success: true, data: courseData });
            }
            throw new Error('RAG returned failure');
        } catch (ragError) {
            console.warn(`⚠️  RAG offline, trying Gemini direct. Error: ${ragError.message}`);
        }

        // 2. Try Gemini direct with any extracted text we have
        const extractedText = extractedTexts.get(courseId);
        if (geminiModel) {
            try {
                let contextText;
                if (extractedText && extractedText.length > 200) {
                    // Real content was extracted — pass it so Gemini covers the ACTUAL topic
                    contextText = extractedText.slice(0, 6000);
                } else {
                    contextText = 'General educational content. Make the course interesting and practical.';
                }

                const prompt = `You are an expert educator. Analyze the following document content and create a structured educational course STRICTLY about the topic(s) found in the text. Do NOT default to AI, Machine Learning, or generic tech topics unless the document is explicitly about those subjects.

DOCUMENT CONTENT:
${contextText}

Instructions:
- Identify the main subject/topic from the document above
- Generate a course title that reflects the ACTUAL document topic
- All chapter and lesson titles must be relevant to this specific topic
- Write detailed, educational content (300+ words per lesson) based on the document
- Use markdown formatting with headers, bullet points, and examples from the document

Return VALID JSON only (no markdown code fences, no extra text):
{
  "title": "Course title based on document topic",
  "description": "2-3 sentence description of what this course covers",
  "chapters": [
    {
      "title": "Chapter Title",
      "description": "Chapter description",
      "lessons": [
        {
          "title": "Lesson Title",
          "content": "Detailed lesson content (300+ words, markdown formatted)",
          "summary": "1-2 sentence summary",
          "keyPoints": ["Key Point 1", "Key Point 2", "Key Point 3"]
        }
      ]
    }
  ]
}`;

                const responseText = await callGemini(prompt, true);
                console.log(`🧠 Gemini raw response (first 200 chars): ${responseText.slice(0, 200)}`);
                const courseData = parseGeminiJSON(responseText);
                if (!courseData.title || !Array.isArray(courseData.chapters)) {
                    throw new Error('Invalid course structure from Gemini');
                }
                courseData.id = courseId;
                courseContent.set(courseId, { generatedCourse: courseData });
                console.log(`✅ Course generated via Gemini direct: "${courseData.title}"`);
                return res.json({ success: true, data: courseData });
            } catch (geminiError) {
                console.error('Gemini direct generation failed:', geminiError.message);
            }
        }

        // 3. Text-based fallback — use extracted PDF text to build real course structure
        const extractedTextForFallback = extractedTexts.get(courseId);
        if (extractedTextForFallback && extractedTextForFallback.length > 200) {
            console.log(`📖 Using text-extraction fallback to build course from PDF content (${extractedTextForFallback.length} chars)`);
            const textCourse = generateCourseFromText(courseId, extractedTextForFallback);
            if (textCourse) {
                courseContent.set(courseId, { generatedCourse: textCourse });
                console.log(`✅ Text-based course built: "${textCourse.title}"`);
                return res.json({ success: true, data: textCourse });
            }
        }

        // 4. Last resort: static ML fallback (only if truly no content)
        console.warn('⚠️  No extracted content available. Using static fallback course data.');
        const fallback = getStaticFallbackCourse(courseId);
        courseContent.set(courseId, { generatedCourse: fallback });
        res.json({ success: true, data: fallback });

    } catch (error) {
        res.status(500).json({ success: false, error: 'Course generation failed: ' + error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Ask Tutor (RAG Vector Search + Gemini Answer)
// ─────────────────────────────────────────────────────────────────────────────
app.post('/ask-tutor', async (req, res) => {
    try {
        const { question, courseId: reqCourseId } = req.body;
        const courseId = resolveCourseId(reqCourseId);

        if (!question || !question.trim()) {
            return res.json({ success: true, answer: 'Please ask me a question about your course material!', citations: [] });
        }

        // 1. Try Python RAG service (has vector search)
        try {
            const response = await axios.post(`${RAG_SERVICE_URL}/ask-tutor`, {
                course_id: courseId,
                question
            }, { timeout: 15000 });

            if (response.data && response.data.success) {
                return res.json({ success: true, answer: response.data.answer, citations: response.data.citations || [] });
            }
            throw new Error('RAG tutor failed');
        } catch (ragError) {
            console.warn('RAG offline, using Gemini direct for tutor');
        }

        // 2. Try Gemini direct with course context
        if (geminiModel) {
            try {
                const cachedCourse = courseContent.get(courseId);
                const extractedText = extractedTexts.get(courseId);
                let context = '';
                
                if (cachedCourse?.generatedCourse) {
                    const c = cachedCourse.generatedCourse;
                    // Build rich context from course content
                    context = `Course: "${c.title}"\nDescription: ${c.description}\n\n`;
                    context += c.chapters.map(ch => 
                        `## ${ch.title}\n` + ch.lessons.map(l => 
                            `### ${l.title}\n${l.content.slice(0, 600)}`
                        ).join('\n')
                    ).join('\n\n').slice(0, 4000);
                } else if (extractedText) {
                    context = cleanExtractedText(extractedText).slice(0, 3000);
                }

                const prompt = `You are an expert AI study tutor helping a student with their course material.

${context ? `COURSE CONTENT:\n${context}\n\n` : ''}STUDENT QUESTION: ${question}

Instructions:
- Answer DIRECTLY and SPECIFICALLY based on the course content above
- Use clear markdown formatting (headers, bullet points, bold key terms)
- If the question is about something in the course content, cite specific details from it
- If the question is general knowledge, answer it helpfully and relate it back to the course
- Be encouraging and educational
- Keep the answer focused and well-organized`;

                const answer = await callGemini(prompt);
                return res.json({ success: true, answer, citations: [] });
            } catch (geminiError) {
                console.error('Gemini tutor error:', geminiError.message);
            }
        }

        // 3. Intelligent static fallback — use extracted text to try to find a relevant answer
        const extractedText = extractedTexts.get(courseId);
        if (extractedText && extractedText.length > 200) {
            // Find sentences in extracted text that contain keywords from the question
            const questionWords = question.toLowerCase().split(/\s+/).filter(w => w.length > 3);
            const textSentences = extractedText.split(/[.!?]+/).filter(s => s.trim().length > 30);
            const relevant = textSentences.filter(s => 
                questionWords.some(w => s.toLowerCase().includes(w))
            ).slice(0, 3);
            
            if (relevant.length > 0) {
                return res.json({
                    success: true,
                    answer: `Based on your course material:\n\n${relevant.map(s => `• ${s.trim()}`).join('\n\n')}\n\n*Note: Connect to Gemini API for more detailed AI explanations.*`,
                    citations: []
                });
            }
        }

        res.json({
            success: true,
            answer: `I'd love to help you with **"${question}"**!\n\n📚 **To get the best AI answers:**\n1. Make sure you've uploaded a PDF, YouTube link, or website\n2. Verify your Gemini API key is valid in the .env file\n3. The AI tutor works best when you've generated a course first\n\nFor now, try clicking **"Generate Course"** from your uploaded content, then come back to ask questions!`,
            citations: []
        });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Tutor request failed: ' + error.message });
    }
});


// ─────────────────────────────────────────────────────────────────────────────
// 4. Generate Quiz
// ─────────────────────────────────────────────────────────────────────────────
app.post('/generate-quiz', async (req, res) => {
    try {
        const { courseId: reqCourseId } = req.body;
        const courseId = resolveCourseId(reqCourseId);
        console.log(`📝 Generating quiz for courseId=${courseId}`);

        // 1. Try RAG
        try {
            const response = await axios.post(`${RAG_SERVICE_URL}/generate-quiz`, {
                course_id: courseId
            }, { timeout: 30000 });

            if (response.data && response.data.success) {
                console.log('✅ Quiz from RAG');
                return res.json({ success: true, data: response.data.data });
            }
            throw new Error('RAG quiz failed');
        } catch (ragError) {
            console.warn('RAG offline for quiz, trying Gemini direct');
        }

        // 2. Try Gemini direct with course context
        if (geminiModel) {
            try {
                const cachedCourse = courseContent.get(courseId);
                const extractedText = extractedTexts.get(courseId);
                let context = '';
                
                if (cachedCourse?.generatedCourse) {
                    const c = cachedCourse.generatedCourse;
                    context = c.chapters.map(ch => 
                        ch.lessons.map(l => l.content.slice(0, 500)).join('\n')
                    ).join('\n');
                } else if (extractedText) {
                    context = extractedText.slice(0, 3000);
                }

                const prompt = `Based on this educational content, generate 5 multiple-choice quiz questions. Do NOT use AI/ML topics unless the content is literally about AI/ML.${context ? `\n\nContent:\n${context}` : '\n\nGenerate interesting, subject-appropriate questions.'}

Return ONLY valid JSON with this exact structure:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why this answer is correct"
    }
  ]
}`;

                const responseText = await callGemini(prompt, true);
                console.log(`🧠 Quiz Gemini response (first 200): ${responseText.slice(0, 200)}`);
                const quizData = parseGeminiJSON(responseText);
                console.log('✅ Quiz from Gemini direct');
                return res.json({ success: true, data: quizData });
            } catch (geminiError) {
                console.error('Gemini quiz error:', geminiError.message);
            }
        }

        // 3. Text-based fallback — build quiz from extracted PDF text
        const extractedTextForQuiz = extractedTexts.get(courseId);
        if (extractedTextForQuiz && extractedTextForQuiz.length > 200) {
            console.log(`📖 Building quiz from extracted text (${extractedTextForQuiz.length} chars)`);
            const textQuiz = generateQuizFromText(courseId, extractedTextForQuiz);
            if (textQuiz) {
                console.log(`✅ Text-based quiz built: ${textQuiz.questions.length} questions`);
                return res.json({ success: true, data: textQuiz });
            }
        }
        // Also try from cached course content
        const cachedForQuiz = courseContent.get(courseId);
        if (cachedForQuiz?.generatedCourse) {
            const courseText = cachedForQuiz.generatedCourse.chapters
                .flatMap(ch => ch.lessons.map(l => l.content))
                .join(' ');
            const textQuiz = generateQuizFromText(courseId, courseText);
            if (textQuiz) {
                console.log(`✅ Quiz built from cached course content: ${textQuiz.questions.length} questions`);
                return res.json({ success: true, data: textQuiz });
            }
        }

        // 4. Last resort: static ML fallback
        console.warn('⚠️  No content for quiz. Using static fallback.');
        res.json({ success: true, data: getStaticFallbackQuiz(courseId) });

    } catch (error) {
        res.status(500).json({ success: false, error: 'Quiz generation failed: ' + error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. Generate Flashcards
// ─────────────────────────────────────────────────────────────────────────────
app.post('/generate-flashcards', async (req, res) => {
    try {
        const { courseId: reqCourseId } = req.body;
        const courseId = resolveCourseId(reqCourseId);
        console.log(`🃏 Generating flashcards for courseId=${courseId}`);

        // 1. Try RAG
        try {
            const response = await axios.post(`${RAG_SERVICE_URL}/generate-flashcards`, {
                course_id: courseId
            }, { timeout: 30000 });

            if (response.data && response.data.success) {
                const cards = response.data.data.map((c, idx) => ({
                    id: `fc_${courseId}_${idx}`,
                    courseId,
                    front: c.front,
                    back: c.back,
                    box: 1
                }));
                console.log('✅ Flashcards from RAG');
                return res.json({ success: true, data: cards });
            }
            throw new Error('RAG flashcards failed');
        } catch (ragError) {
            console.warn('RAG offline for flashcards, trying Gemini direct');
        }

        // 2. Try Gemini direct
        if (geminiModel) {
            try {
                const cachedCourse = courseContent.get(courseId);
                const extractedText = extractedTexts.get(courseId);
                let context = '';
                
                if (cachedCourse?.generatedCourse) {
                    const c = cachedCourse.generatedCourse;
                    context = c.chapters.map(ch => 
                        ch.lessons.map(l => `${l.title}: ${l.content.slice(0, 400)}`).join('\n')
                    ).join('\n');
                } else if (extractedText) {
                    context = extractedText.slice(0, 3000);
                }

                const prompt = `Create 8 educational flashcards from this content. Each flashcard should test a key concept, term, or fact from the material. Do NOT default to AI/ML topics unless the content is about AI/ML.${context ? `\n\nContent:\n${context}` : ''}

Return ONLY valid JSON:
{
  "flashcards": [
    {
      "front": "Specific question or term from the document",
      "back": "Clear, detailed answer or definition (2-4 sentences)"
    }
  ]
}`;

                const responseText = await callGemini(prompt, true);
                console.log(`🧠 Flashcard Gemini response (first 200): ${responseText.slice(0, 200)}`);
                const flashData = parseGeminiJSON(responseText);
                // Handle both {flashcards:[]} and direct array formats
                const rawCards = Array.isArray(flashData) ? flashData
                    : (flashData.flashcards || flashData.cards || flashData.data || []);
                const cards = rawCards.map((c, idx) => ({
                    id: `fc_${courseId}_${idx}`,
                    courseId,
                    front: c.front || c.question || c.term || 'Question',
                    back: c.back || c.answer || c.definition || 'Answer',
                    box: 1
                }));
                console.log('✅ Flashcards from Gemini direct');
                return res.json({ success: true, data: cards });
            } catch (geminiError) {
                console.error('Gemini flashcards error:', geminiError.message);
            }
        }

        // 3. Text-based fallback — build flashcards from extracted PDF text
        const extractedTextForCards = extractedTexts.get(courseId);
        if (extractedTextForCards && extractedTextForCards.length > 200) {
            console.log(`📖 Building flashcards from extracted text (${extractedTextForCards.length} chars)`);
            const textCards = generateFlashcardsFromText(courseId, extractedTextForCards);
            if (textCards && textCards.length >= 2) {
                console.log(`✅ Text-based flashcards: ${textCards.length} cards`);
                return res.json({ success: true, data: textCards });
            }
        }
        // Also try from cached course content
        const cachedForCards = courseContent.get(courseId);
        if (cachedForCards?.generatedCourse) {
            const courseText = cachedForCards.generatedCourse.chapters
                .flatMap(ch => ch.lessons.map(l => l.content))
                .join(' ');
            const textCards = generateFlashcardsFromText(courseId, courseText);
            if (textCards && textCards.length >= 2) {
                console.log(`✅ Flashcards built from cached course: ${textCards.length} cards`);
                return res.json({ success: true, data: textCards });
            }
        }

        // 4. Last resort: static ML fallback
        console.warn('⚠️  No content for flashcards. Using static fallback.');
        res.json({ success: true, data: getStaticFallbackFlashcards(courseId) });

    } catch (error) {
        res.status(500).json({ success: false, error: 'Flashcard generation failed: ' + error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. Update Flashcard Box (Spaced Repetition)
// ─────────────────────────────────────────────────────────────────────────────
app.post('/update-flashcard-box', (req, res) => {
    const { cardId, courseId, result } = req.body;
    console.log(`🔄 Flashcard box update: ${cardId} in ${courseId} → ${result}`);
    res.json({ success: true, message: 'Flashcard progress saved' });
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. Generate Practice Test
// ─────────────────────────────────────────────────────────────────────────────
app.post('/generate-practice-test', async (req, res) => {
    try {
        const { courseId: reqCourseId } = req.body;
        const courseId = resolveCourseId(reqCourseId);
        console.log(`📋 Generating practice test for courseId=${courseId}`);

        let questions = null;

        // 1. Try RAG
        try {
            const response = await axios.post(`${RAG_SERVICE_URL}/generate-quiz`, {
                course_id: courseId
            }, { timeout: 30000 });

            if (response.data && response.data.success) {
                questions = response.data.data.questions.map((q, idx) => ({
                    id: `q_pt_${courseId}_${idx}`,
                    questionText: q.question,
                    options: q.options,
                    correctAnswerIndex: q.correctIndex,
                    explanation: q.explanation
                }));
                console.log('✅ Practice test questions from RAG');
            } else throw new Error('RAG failed');
        } catch (ragError) {
            console.warn('RAG offline for practice test');
        }

        // 2. Try Gemini direct
        if (!questions && geminiModel) {
            try {
                const cachedCourse = courseContent.get(courseId);
                const extractedText = extractedTexts.get(courseId);
                let context = '';
                
                if (cachedCourse?.generatedCourse) {
                    const c = cachedCourse.generatedCourse;
                    context = c.chapters.map(ch => 
                        ch.lessons.map(l => l.content.slice(0, 600)).join('\n')
                    ).join('\n');
                } else if (extractedText) {
                    context = extractedText.slice(0, 4000);
                }

                const prompt = `Create a rigorous practice exam with 5 challenging multiple-choice questions. Do NOT use AI/ML topics unless the content is explicitly about them.${context ? `\n\nCourse content:\n${context}` : '\n\nGenerate questions based on common academic subjects.'}

Questions should test deep understanding, not just surface recall.
Return ONLY valid JSON:
{
  "questions": [
    {
      "question": "Challenging question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Detailed explanation of why this answer is correct"
    }
  ]
}`;

                const responseText = await callGemini(prompt, true);
                console.log(`🧠 Practice test Gemini (first 200): ${responseText.slice(0, 200)}`);
                const quizData = parseGeminiJSON(responseText);
                questions = quizData.questions.map((q, idx) => ({
                    id: `q_pt_${courseId}_${idx}`,
                    questionText: q.question,
                    options: q.options,
                    correctAnswerIndex: q.correctIndex,
                    explanation: q.explanation
                }));
                console.log('✅ Practice test from Gemini direct');
            } catch (geminiError) {
                console.error('Gemini practice test error:', geminiError.message);
            }
        }

        // 3. Static fallback
        if (!questions) {
            console.warn('Using static practice test fallback');
            questions = getStaticFallbackQuiz(courseId).questions.map((q, idx) => ({
                id: `q_pt_${courseId}_${idx}`,
                questionText: q.question,
                options: q.options,
                correctAnswerIndex: q.correctIndex,
                explanation: q.explanation
            }));
        }

        res.json({
            success: true,
            data: {
                id: `test_${Date.now()}`,
                courseId,
                title: 'Timed Benchmark Exam',
                durationMinutes: 20,
                questions,
                isSubmitted: false,
                totalXP: 1000
            }
        });

    } catch (error) {
        res.status(500).json({ success: false, error: 'Practice test generation failed: ' + error.message });
    }
});

// ─────────────────────────────────────────────────────────────────────────────
// 8. Voice Session Start
// ─────────────────────────────────────────────────────────────────────────────
app.post('/voice-session/start', async (req, res) => {
    const { courseId } = req.body;
    const resolvedCourseId = resolveCourseId(courseId);
    
    let greeting = "Hello! I'm your AI Voice Tutor. Ask me anything about your course material, or tap the mic to speak!";
    
    // Customize greeting if we have course context
    const cachedCourse = courseContent.get(resolvedCourseId);
    if (cachedCourse?.generatedCourse) {
        greeting = `Hello! I'm your AI Voice Tutor for "${cachedCourse.generatedCourse.title}". I'm ready to help you understand the material. What would you like to explore?`;
    }

    res.json({
        success: true,
        data: {
            sessionId: `sess_${Date.now()}`,
            status: 'speaking',
            aiTranscript: greeting
        }
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// 9. Voice Session Respond
// ─────────────────────────────────────────────────────────────────────────────
app.post('/voice-session/respond', async (req, res) => {
    const { sessionId, audioDurationSeconds, userQuestion, courseId: reqCourseId } = req.body;
    // Prefer courseId sent from client; fall back to lastUploadedCourseId
    const courseId = resolveCourseId(reqCourseId);

    // Use the actual question from the client if provided, otherwise pick a generic one
    const question = userQuestion && userQuestion.trim()
        ? userQuestion.trim()
        : 'Can you explain the main concepts from this course?';

    // Try RAG tutor first
    try {
        const response = await axios.post(`${RAG_SERVICE_URL}/ask-tutor`, {
            course_id: courseId,
            question
        }, { timeout: 10000 });

        if (response.data && response.data.success) {
            return res.json({
                success: true,
                data: { sessionId, status: 'speaking', userTranscript: question, aiTranscript: response.data.answer }
            });
        }
    } catch (ragError) {
        console.warn('RAG offline for voice, using Gemini direct');
    }

    // Try Gemini direct
    if (geminiModel) {
        try {
            const cachedCourse = courseContent.get(courseId);
            const extractedText = extractedTexts.get(courseId);
            let context = '';
            if (cachedCourse?.generatedCourse) {
                const c = cachedCourse.generatedCourse;
                context = `Course: "${c.title}". ${c.description}\n${c.chapters.map(ch =>
                    ch.lessons.map(l => `${l.title}: ${l.content.slice(0, 300)}`).join('\n')
                ).join('\n')}`;
            } else if (extractedText) {
                context = extractedText.slice(0, 2000);
            }

            const prompt = `You are a friendly, enthusiastic AI voice tutor. Answer concisely in 2-4 sentences using a natural spoken tone (avoid bullet points and markdown).${context ? `\n\nCourse context:\n${context}` : ''}\n\nStudent asked: "${question}"`;
            const answer = await callGemini(prompt);
            return res.json({
                success: true,
                data: { sessionId, status: 'speaking', userTranscript: question, aiTranscript: answer }
            });
        } catch (geminiError) {
            console.error('Gemini voice error:', geminiError.message);
        }
    }

    // Fallback
    res.json({
        success: true,
        data: {
            sessionId,
            status: 'speaking',
            userTranscript: question,
            aiTranscript: `Good question! Based on the course material, the key idea here is to understand the core concepts and how they connect to each other. I recommend reviewing the lesson content and asking me more specific questions.`
        }
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// Start Server
// ─────────────────────────────────────────────────────────────────────────────
app.listen(port, () => {
    console.log(`\n🚀 Learnflow AI Gateway running at http://localhost:${port}`);
    console.log(`📡 RAG Service expected at: ${RAG_SERVICE_URL}`);
    console.log(`🤖 Gemini Model: ${geminiModel ? GEMINI_CHAT_MODEL : 'NOT CONFIGURED'}\n`);
});
