import { dailyAI } from './server/dailyAdaptive.ts';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import dotenv from 'dotenv';
import {
  chatWithGermanTutor,
  generateSessionSummary,
  getHelpWithPhrase,
  evaluateWritingSubmission,
  generateCustomTopicOpening,
  completeVocabularyCard,
  generateLevelFlashcards,
  evaluateLearnerSentence,
  extractVocabularyFromMediaOrText,
  generateTargetedRevisionExercise,
  generateBatchTargetedRevision,
  generateAdaptiveExercises,
  generateAdaptiveGrammarChallenge,
  generateAdaptiveReading,
  generateAdaptiveWritingPrompt,
  generateAdaptiveTestQuestions,
  generateAdaptiveListeningExercise,
} from './server/geminiService.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Open CORS configuration so any client with the link can access API endpoints
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return;
    }
    next();
  });

  app.use(express.json({ limit: '15mb' }));

  // API health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/daily-adaptive/:action', async (req, res) => {
    try {
      if (!['generate','writing'].includes(req.params.action)) { res.sendStatus(404); return; }
      res.json(await dailyAI(req.body, req.params.action === 'writing'));
    } catch (e) { res.status(502).json({error: e instanceof Error ? e.message : 'Daily practice unavailable'}); }
  });
  // API routes
  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const { messages, userLevelPreference, scenarioContext } = req.body;
      if (!messages || !Array.isArray(messages)) {
        res.status(400).json({ error: 'Messages array is required' });
        return;
      }
      const response = await chatWithGermanTutor(
        messages,
        userLevelPreference,
        scenarioContext
      );
      res.json(response);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Chat error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  app.post('/api/session-summary', async (req: Request, res: Response) => {
    try {
      const { messages, userLevelPreference } = req.body;
      if (!messages || !Array.isArray(messages)) {
        res.status(400).json({ error: 'Messages array is required' });
        return;
      }
      const summary = await generateSessionSummary(messages, userLevelPreference);
      res.json(summary);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Summary error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  app.post('/api/help-phrase', async (req: Request, res: Response) => {
    try {
      const { englishQuery, context, userLevelPreference } = req.body;
      if (!englishQuery) {
        res.status(400).json({ error: 'Query is required' });
        return;
      }
      const help = await getHelpWithPhrase(englishQuery, context, userLevelPreference);
      res.json(help);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Help phrase error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  app.post('/api/evaluate-writing', async (req: Request, res: Response) => {
    try {
      const {
        text,
        taskTitle,
        taskType,
        targetLevel,
        taskCategory,
        bulletPoints,
        hasScoringSystem,
      } = req.body;

      if (!text || !taskTitle) {
        res.status(400).json({ error: 'Text and taskTitle are required' });
        return;
      }
      const evaluation = await evaluateWritingSubmission(
        text,
        taskTitle,
        taskType || 'essay',
        targetLevel || 'A2',
        taskCategory,
        Array.isArray(bulletPoints) ? bulletPoints : undefined,
        hasScoringSystem
      );
      res.json(evaluation);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Writing evaluation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  app.post('/api/custom-topic-start', async (req: Request, res: Response) => {
    try {
      const { topic, userLevelPreference } = req.body;
      if (!topic || typeof topic !== 'string' || !topic.trim()) {
        res.status(400).json({ error: 'Topic string is required' });
        return;
      }
      const customOpening = await generateCustomTopicOpening(
        topic.trim(),
        userLevelPreference || 'A2'
      );
      res.json(customOpening);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Custom topic start error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Complete partial vocabulary item with AI
  app.post('/api/vocabulary/complete', async (req: Request, res: Response) => {
    try {
      const { german, english, article, plural, exampleSentence, level } = req.body;
      const completed = await completeVocabularyCard({
        german,
        english,
        article,
        plural,
        exampleSentence,
        level,
      });
      res.json(completed);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Vocabulary completion error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate level-specific flashcards
  app.post('/api/vocabulary/generate', async (req: Request, res: Response) => {
    try {
      const { level, count, theme } = req.body;
      const cards = await generateLevelFlashcards(
        level || 'A2',
        Number(count) || 6,
        theme
      );
      res.json(cards);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Vocabulary generation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Evaluate learner sentence in "Produce your own sentence" mode
  app.post('/api/vocabulary/evaluate-sentence', async (req: Request, res: Response) => {
    try {
      const { targetWord, learnerSentence, level } = req.body;
      if (!targetWord || !learnerSentence) {
        res.status(400).json({ error: 'targetWord and learnerSentence are required' });
        return;
      }
      const evaluation = await evaluateLearnerSentence(
        targetWord,
        learnerSentence,
        level || 'A2'
      );
      res.json(evaluation);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Sentence evaluation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Extract vocabulary from an image or document/text with AI
  app.post('/api/vocabulary/extract-media', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, documentText, level } = req.body;
      if (!imageBase64 && (!documentText || !documentText.trim())) {
        res.status(400).json({ error: 'Either an image or document text is required' });
        return;
      }
      const extracted = await extractVocabularyFromMediaOrText({
        imageBase64,
        mimeType,
        documentText,
        level: level || 'A2',
      });
      res.json(extracted);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Vocabulary extraction error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate brand new targeted exercise based on a specific recorded mistake
  app.post('/api/revision/generate-exercise', async (req: Request, res: Response) => {
    try {
      const { mistake } = req.body;
      if (!mistake || !mistake.concept) {
        res.status(400).json({ error: 'Mistake object with concept is required' });
        return;
      }
      const exercise = await generateTargetedRevisionExercise(mistake);
      res.json(exercise);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Revision exercise generation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate batch of targeted exercises for active mistakes
  app.post('/api/revision/generate-batch', async (req: Request, res: Response) => {
    try {
      const { mistakes } = req.body;
      if (!Array.isArray(mistakes)) {
        res.status(400).json({ error: 'Mistakes array is required' });
        return;
      }
      const exercises = await generateBatchTargetedRevision(mistakes);
      res.json(exercises);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Batch revision generation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate fresh, non-repeating adaptive exercises (exercises, satzbildung, uebersetzung)
  app.post('/api/adaptive/generate-exercises', async (req: Request, res: Response) => {
    try {
      const {
        level,
        activityType,
        skillOrConcept,
        exerciseType,
        excludeSnippets,
        difficultySublevel,
        count,
      } = req.body;

      if (!level || !skillOrConcept) {
        res.status(400).json({ error: 'Level and skillOrConcept are required' });
        return;
      }

      const exercises = await generateAdaptiveExercises({
        level,
        activityType: activityType || 'exercises',
        skillOrConcept,
        exerciseType,
        excludeSnippets: Array.isArray(excludeSnippets) ? excludeSnippets : [],
        difficultySublevel: Number(difficultySublevel) || 1,
        count: Number(count) || 3,
      });

      res.json(exercises);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Adaptive exercises generation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate fresh challenge for a specific grammar rule
  app.post('/api/adaptive/generate-grammar-challenge', async (req: Request, res: Response) => {
    try {
      const {
        level,
        topicId,
        topicTitle,
        keyRule,
        excludeQuestions,
        difficultySublevel,
      } = req.body;

      if (!level || !topicTitle || !keyRule) {
        res.status(400).json({ error: 'level, topicTitle, and keyRule are required' });
        return;
      }

      const challenge = await generateAdaptiveGrammarChallenge({
        level,
        topicId: topicId || 'grammar-topic',
        topicTitle,
        keyRule,
        excludeQuestions: Array.isArray(excludeQuestions) ? excludeQuestions : [],
        difficultySublevel: Number(difficultySublevel) || 1,
      });

      res.json(challenge);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Adaptive grammar challenge error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate fresh authentic reading passage with comprehension questions
  app.post('/api/adaptive/generate-reading', async (req: Request, res: Response) => {
    try {
      const { level, excludeTitles, difficultySublevel } = req.body;
      if (!level) {
        res.status(400).json({ error: 'Level is required' });
        return;
      }

      const reading = await generateAdaptiveReading({
        level,
        excludeTitles: Array.isArray(excludeTitles) ? excludeTitles : [],
        difficultySublevel: Number(difficultySublevel) || 1,
      });

      res.json(reading);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Adaptive reading generation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate fresh writing task/scenario
  app.post('/api/adaptive/generate-writing-prompt', async (req: Request, res: Response) => {
    try {
      const { level, category, targetedWeakness, excludeTitles, difficultySublevel } = req.body;
      if (!level) {
        res.status(400).json({ error: 'Level is required' });
        return;
      }

      const prompt = await generateAdaptiveWritingPrompt({
        level,
        category,
        targetedWeakness,
        excludeTitles: Array.isArray(excludeTitles) ? excludeTitles : [],
        difficultySublevel: Number(difficultySublevel) || 1,
      });

      res.json(prompt);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Adaptive writing prompt error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate fresh level test diagnostic questions
  app.post('/api/adaptive/generate-test-questions', async (req: Request, res: Response) => {
    try {
      const { level, count, excludeQuestions, difficultySublevel } = req.body;
      if (!level) {
        res.status(400).json({ error: 'Level is required' });
        return;
      }

      const questions = await generateAdaptiveTestQuestions({
        level,
        count: Number(count) || 3,
        excludeQuestions: Array.isArray(excludeQuestions) ? excludeQuestions : [],
        difficultySublevel: Number(difficultySublevel) || 1,
      });

      res.json(questions);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Adaptive test questions error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Generate fresh authentic listening exercise with audio passage and comprehension questions
  app.post('/api/adaptive/generate-listening', async (req: Request, res: Response) => {
    try {
      const { level, category, excludeTitles, difficultySublevel } = req.body;
      if (!level) {
        res.status(400).json({ error: 'Level is required' });
        return;
      }

      const exercise = await generateAdaptiveListeningExercise({
        level,
        category: typeof category === 'string' ? category : undefined,
        excludeTitles: Array.isArray(excludeTitles) ? excludeTitles : [],
        difficultySublevel: Number(difficultySublevel) || 1,
      });

      res.json(exercise);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Adaptive listening generation error:', errorMsg);
      res.status(500).json({ error: errorMsg });
    }
  });

  // Vite middleware for development vs static file serving in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
