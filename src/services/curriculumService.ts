import {
  CEFRLevel,
  CurriculumTopic,
  CurriculumSectionId,
  CurriculumTopicStatus,
  CurriculumLevelProgress,
  ExerciseProgressRecord,
} from '../types.ts';
import { CURRICULUM_TOPICS, CURRICULUM_SECTIONS } from '../data/curriculumData.ts';
import { LEVEL_READINGS } from '../data/levelCurriculum.ts';
import { exerciseProgressStorage } from './exerciseProgressStorage.ts';
import { mistakeStorage } from './mistakeStorage.ts';
import { listeningStorage } from './listeningStorage.ts';

// These authored passages are the exact lessons described by these curriculum cards.
// Other reading topics and generated passages must not inherit their progress.
const READING_LESSON_BY_TOPIC: Record<string, string> = {
  'a1-read-1': 'read-a1',
  'a2-read-1': 'read-a2',
  'b1-read-1': 'read-b1',
  'b2-read-1': 'read-b2',
};

class CurriculumService {
  /**
   * Get all topics for a specific CEFR level ordered from foundational to advanced
   */
  public getTopicsForLevel(level: CEFRLevel): CurriculumTopic[] {
    return CURRICULUM_TOPICS.filter((t) => t.level === level).sort((a, b) => {
      // Primary sort by section order, secondary sort by topic order
      const secIndexA = CURRICULUM_SECTIONS.findIndex((s) => s.id === a.section);
      const secIndexB = CURRICULUM_SECTIONS.findIndex((s) => s.id === b.section);
      if (secIndexA !== secIndexB) {
        return secIndexA - secIndexB;
      }
      return a.order - b.order;
    });
  }

  /**
   * Get all topics for a specific section and level
   */
  public getTopicsForSection(level: CEFRLevel, section: CurriculumSectionId): CurriculumTopic[] {
    return CURRICULUM_TOPICS.filter((t) => t.level === level && t.section === section).sort(
      (a, b) => a.order - b.order
    );
  }

  /**
   * Find topic by its unique ID
   */
  public getTopicById(id: string): CurriculumTopic | undefined {
    return CURRICULUM_TOPICS.find((t) => t.id === id);
  }

  private getTopicEvidence(topic: CurriculumTopic) {
    const savedTopic = exerciseProgressStorage.getRecord(topic.id);
    const direct = savedTopic?.level === topic.level ? savedTopic : undefined;
    const lessonQuestionIds: string[][] = [];
    if (topic.section === 'reading') {
      const passage = LEVEL_READINGS[topic.level];
      if (passage?.id === READING_LESSON_BY_TOPIC[topic.id]) {
        lessonQuestionIds.push(passage.questions.map((_, index) => `reading-${passage.id}-q${index}`));
      }
    } else if (topic.section === 'listening') {
      for (const item of listeningStorage.getItemsForLevel(topic.level)) {
        if (item.topicId === topic.id && Array.isArray(item.questions) && item.questions.length) {
          lessonQuestionIds.push(item.questions.map(question => `${item.id}-${question.id}`));
        }
      }
    }
    const linkedLessons = lessonQuestionIds.map(ids => ids.map(id => {
      const record = exerciseProgressStorage.getRecord(id);
      const expectedActivity = topic.section === 'reading' ? 'lesen' : 'hoeren';
      return record?.level === topic.level && record.activityType === expectedActivity ? record : undefined;
    }));
    const records = [direct, ...linkedLessons.flat()].filter((record): record is ExerciseProgressRecord => record !== undefined && record.timesAttempted > 0);
    return {
      hasAttempts: records.length > 0,
      needsReview: records.some(record => record.masteryStatus === 'needs_review'),
      // Answering three different questions once is one pass, not repeated mastery.
      mastered: direct?.masteryStatus === 'mastered' || linkedLessons.some(lesson => lesson.length > 0
        && lesson.every(record => record?.masteryStatus === 'mastered' && record.consecutiveCorrect >= 2)),
      lastAttemptedAt: records.reduce((latest, record) => record.lastAttemptedAt > latest ? record.lastAttemptedAt : latest, ''),
    };
  }

  /**
   * Determine dynamic status of a topic based on real storage history
   */
  public getTopicStatus(topic: CurriculumTopic): CurriculumTopicStatus {
    const evidence = this.getTopicEvidence(topic);
    const unmasteredMistakes = mistakeStorage.getUnmasteredMistakes();

    // Check if any active mistakes match this topic's concepts or context
    // Comprehension is linked to an exact passage/audio above. Generic terms such as
    // "Leseverstehen" must not mark every reading lesson as needing practice.
    const hasActiveMistake = !['reading', 'listening'].includes(topic.section) && unmasteredMistakes.some(
      (m) =>
        m.level === topic.level &&
        topic.targetConcepts.some((c) =>
          m.concept.toLowerCase().includes(c.toLowerCase()) ||
          m.userMistake.toLowerCase().includes(c.toLowerCase()) ||
          (m.sourceContext && m.sourceContext.toLowerCase().includes(c.toLowerCase()))
        )
    );

    if (hasActiveMistake || evidence.needsReview) {
      return 'needs_practice';
    }

    if (evidence.hasAttempts) {
      if (evidence.mastered) {
        return 'mastered';
      }
      return 'learning';
    }

    // If not started yet, check if this is the "Up Next" topic in sequence
    const levelTopics = this.getTopicsForLevel(topic.level);
    const firstUnfinished = levelTopics.find((t) => {
      const topicEvidence = this.getTopicEvidence(t);
      return !topicEvidence.mastered || topicEvidence.needsReview;
    });

    if (firstUnfinished && firstUnfinished.id === topic.id) {
      return 'up_next';
    }

    return 'available';
  }

  /**
   * Get the current adaptive difficulty sublevel (1 to 5) for a topic
   */
  public getDifficultySublevel(topic: CurriculumTopic): number {
    const record = exerciseProgressStorage.getRecord(topic.id);
    if (!record) {
      return topic.difficultySublevelRange[0] || 1;
    }
    return record.difficultySublevel || 1;
  }

  /**
   * Compute comprehensive level progress for the learner
   */
  public getLevelProgress(level: CEFRLevel): CurriculumLevelProgress {
    const topics = this.getTopicsForLevel(level);
    let masteredCount = 0;
    let learningCount = 0;
    let needsPracticeCount = 0;

    let currentlyLearningTopic: CurriculumTopic | undefined;
    let recommendedNextTopic: CurriculumTopic | undefined;
    const weakAreas: CurriculumTopic[] = [];

    // Find the most recently active topic in progress
    let latestActivityTimestamp = 0;

    topics.forEach((topic) => {
      const status = this.getTopicStatus(topic);
      const evidence = this.getTopicEvidence(topic);

      if (status === 'mastered') {
        masteredCount++;
      } else if (status === 'needs_practice') {
        needsPracticeCount++;
        weakAreas.push(topic);
      } else if (status === 'learning') {
        learningCount++;
      }

      // Check for currently learning candidate
      if (evidence.hasAttempts && status !== 'mastered') {
        const time = new Date(evidence.lastAttemptedAt).getTime();
        if (time > latestActivityTimestamp) {
          latestActivityTimestamp = time;
          currentlyLearningTopic = topic;
        }
      }

      // Find first recommended next topic
      if (!recommendedNextTopic && (status === 'up_next' || status === 'available' || status === 'learning')) {
        recommendedNextTopic = topic;
      }
    });

    // Fallback: If no next topic found, pick first unmastered
    if (!recommendedNextTopic) {
      recommendedNextTopic = topics.find((t) => this.getTopicStatus(t) !== 'mastered') || topics[0];
    }

    const totalTopics = topics.length;
    const completionPercentage = totalTopics > 0 ? Math.round((masteredCount / totalTopics) * 100) : 0;

    return {
      level,
      totalTopics,
      masteredTopics: masteredCount,
      learningTopics: learningCount,
      needsPracticeTopics: needsPracticeCount,
      completionPercentage,
      currentlyLearningTopic: currentlyLearningTopic || topics[0],
      recommendedNextTopic,
      weakAreasNeedingPractice: weakAreas,
    };
  }

  /**
   * Record attempt on a curriculum topic
   */
  public recordTopicAttempt(params: {
    topicId: string;
    level: CEFRLevel;
    isCorrect: boolean;
    questionSnippet: string;
  }): void {
    const topic = this.getTopicById(params.topicId);
    const skillOrConcept = topic ? topic.germanTitle : params.topicId;

    exerciseProgressStorage.recordAttempt({
      id: params.topicId,
      activityType: 'curriculum',
      level: params.level,
      skillOrConcept,
      questionSnippet: params.questionSnippet,
      isCorrect: params.isCorrect,
    });
  }
}

export const curriculumService = new CurriculumService();
