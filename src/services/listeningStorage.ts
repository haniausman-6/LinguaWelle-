/**
 * Persistent Storage & Management for German Listening Exercises
 * Combines built-in CEFR listening materials with user-generated dynamic exercises.
 */

import { CEFRLevel, ListeningItem } from '../types.ts';
import { LISTENING_ITEMS } from '../data/listeningData.ts';

const GENERATED_LISTENING_KEY = 'deutsch_generated_listening_v1';
const LISTENING_COMPLETION_KEY = 'deutsch_listening_completed_items_v1';

class ListeningStorageService {
  private generatedItems: ListeningItem[] = [];
  private completedItemIds: Set<string> = new Set();
  private listeners: Array<() => void> = [];

  constructor() {
    this.loadState();
  }

  private loadState() {
    if (typeof window === 'undefined') return;

    try {
      const storedGenerated = localStorage.getItem(GENERATED_LISTENING_KEY);
      if (storedGenerated) {
        this.generatedItems = JSON.parse(storedGenerated);
      }

      const storedCompleted = localStorage.getItem(LISTENING_COMPLETION_KEY);
      if (storedCompleted) {
        const parsed = JSON.parse(storedCompleted);
        if (Array.isArray(parsed)) {
          this.completedItemIds = new Set(parsed);
        }
      }
    } catch (err) {
      console.error('Failed to load listening storage:', err);
    }
  }

  private saveState() {
    if (typeof window === 'undefined') return;

    try {
      localStorage.setItem(GENERATED_LISTENING_KEY, JSON.stringify(this.generatedItems));
      localStorage.setItem(
        LISTENING_COMPLETION_KEY,
        JSON.stringify(Array.from(this.completedItemIds))
      );
    } catch (err) {
      console.error('Failed to save listening storage:', err);
    }

    this.notifyListeners();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error in listening storage listener:', e);
      }
    });
  }

  /**
   * Retrieves all listening items for a level (both built-in and generated)
   */
  public getItemsForLevel(level: CEFRLevel): ListeningItem[] {
    const builtIn = LISTENING_ITEMS[level] || [];
    const generatedForLevel = this.generatedItems.filter((item) => item.level === level);
    return [...builtIn, ...generatedForLevel];
  }

  /**
   * Saves a newly generated adaptive listening exercise
   */
  public addGeneratedItem(item: ListeningItem) {
    // Avoid duplicate IDs
    this.generatedItems = [
      { ...item, isGenerated: true },
      ...this.generatedItems.filter((i) => i.id !== item.id),
    ];
    this.saveState();
  }

  /**
   * Removes a generated exercise
   */
  public removeGeneratedItem(id: string) {
    this.generatedItems = this.generatedItems.filter((i) => i.id !== id);
    this.completedItemIds.delete(id);
    this.saveState();
  }

  /**
   * Marks an exercise as fully mastered / completed
   */
  public markItemCompleted(id: string) {
    this.completedItemIds.add(id);
    this.saveState();
  }

  public isItemCompleted(id: string): boolean {
    return this.completedItemIds.has(id);
  }

  public getGeneratedCount(level?: CEFRLevel): number {
    if (level) {
      return this.generatedItems.filter((i) => i.level === level).length;
    }
    return this.generatedItems.length;
  }
}

export const listeningStorage = new ListeningStorageService();
