import React, { useState, useEffect } from 'react';
import {
  Compass,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  BookOpen,
  Sliders,
  FileText,
  PenTool,
  MessageSquare,
  Headphones,
  Award,
  ArrowRight,
  TrendingUp,
  Layers,
  ChevronRight,
  RotateCcw,
  Zap,
} from 'lucide-react';
import {
  CEFRLevel,
  CurriculumTopic,
  CurriculumSectionId,
  CurriculumTopicStatus,
  ActivityType,
} from '../types.ts';
import { CURRICULUM_SECTIONS } from '../data/curriculumData.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { curriculumService } from '../services/curriculumService.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';

interface CurriculumViewProps {
  currentLevel: CEFRLevel;
  onSelectLevel: (level: CEFRLevel) => void;
  onNavigateActivity: (activity: ActivityType, params?: Record<string, any>) => void;
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  currentLevel,
  onSelectLevel,
  onNavigateActivity,
}) => {
  const [activeSectionFilter, setActiveSectionFilter] = useState<CurriculumSectionId | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<CurriculumTopicStatus | 'all'>('all');
  const [, setStorageTick] = useState(0);

  // Subscribe to persistent storage updates
  useEffect(() => {
    const unsubEx = exerciseProgressStorage.subscribe(() => setStorageTick((t) => t + 1));
    const unsubMistake = mistakeStorage.subscribe(() => setStorageTick((t) => t + 1));
    return () => {
      unsubEx();
      unsubMistake();
    };
  }, []);

  const levelInfo = CEFR_LEVELS[currentLevel];
  const levelProgress = curriculumService.getLevelProgress(currentLevel);
  const allLevelTopics = curriculumService.getTopicsForLevel(currentLevel);

  // Filter topics
  const displayedTopics = allLevelTopics.filter((topic) => {
    if (activeSectionFilter !== 'all' && topic.section !== activeSectionFilter) {
      return false;
    }
    if (filterStatus !== 'all') {
      const status = curriculumService.getTopicStatus(topic);
      if (status !== filterStatus) return false;
    }
    return true;
  });

  const getSectionIcon = (section: CurriculumSectionId) => {
    switch (section) {
      case 'vocabulary':
        return <BookOpen className="w-4 h-4 text-amber-600" />;
      case 'grammar':
        return <Sliders className="w-4 h-4 text-indigo-600" />;
      case 'reading':
        return <FileText className="w-4 h-4 text-emerald-600" />;
      case 'writing':
        return <PenTool className="w-4 h-4 text-blue-600" />;
      case 'speaking':
        return <MessageSquare className="w-4 h-4 text-purple-600" />;
      case 'listening':
        return <Headphones className="w-4 h-4 text-teal-600" />;
      case 'tests':
        return <Award className="w-4 h-4 text-rose-600" />;
      default:
        return <Compass className="w-4 h-4 text-stone-600" />;
    }
  };

  const getStatusBadge = (status: CurriculumTopicStatus) => {
    switch (status) {
      case 'mastered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Mastered</span>
          </span>
        );
      case 'needs_practice':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>Needs Practice</span>
          </span>
        );
      case 'learning':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            <span>In Progress</span>
          </span>
        );
      case 'up_next':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 border border-sky-200">
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>Up Next</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-600 border border-stone-200">
            <span>Available</span>
          </span>
        );
    }
  };

  const handleLaunchTopic = (topic: CurriculumTopic) => {
    onNavigateActivity(topic.targetActivity, { topicId: topic.id, level: topic.level });
  };

  return (
    <div id="curriculum-roadmap-view" className="min-w-0 space-y-6">
      {/* Level Selection Bar */}
      <div id="curriculum-level-bar" className="lw-module-intro bg-white border border-stone-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-indigo-600" />
              <h1 className="text-lg font-bold text-stone-900">Your learning path</h1>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Choose your level, then open a topic below. Start with the recommended next lesson or revisit something you want to practise.
            </p>
          </div>

          {/* Level Switcher Buttons */}
          <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
            {(['A1', 'A2', 'B1', 'B2'] as CEFRLevel[]).map((lvl) => {
              const isSelected = lvl === currentLevel;
              return (
                <button
                  key={lvl}
                  id={`curriculum-level-btn-${lvl}`}
                  onClick={() => onSelectLevel(lvl)}
                  aria-pressed={isSelected}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isSelected
                      ? 'bg-white text-stone-900 shadow-sm border border-stone-200'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Level Overview & Dynamic State Banner */}
      <div id="curriculum-level-overview" className="bg-white border border-stone-200 rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-lg text-sm font-bold bg-indigo-100 text-indigo-800">
                {currentLevel} — {levelInfo.name}
              </span>
              <span className="text-xs text-stone-500">
                {levelProgress.masteredTopics} of {levelProgress.totalTopics} Topics Mastered
              </span>
            </div>
            <h2 className="text-xl font-bold text-stone-900 mt-2">{levelInfo.focus}</h2>
            <p className="text-sm text-stone-600 mt-1 max-w-3xl leading-relaxed">
              {levelInfo.description}
            </p>
          </div>

          {/* Completion Meter */}
          <div className="min-w-[160px] bg-stone-50 border border-stone-200 p-4 rounded-xl text-center">
            <span className="text-2xl font-black text-stone-900">{levelProgress.completionPercentage}%</span>
            <span className="block text-xs font-semibold text-stone-500 uppercase tracking-wider mt-0.5">
              Level Mastery
            </span>
            <div className="w-full bg-stone-200 h-2 rounded-full overflow-hidden mt-2">
              <div
                className="bg-indigo-600 h-full transition-all duration-500"
                style={{ width: `${levelProgress.completionPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* 4 State Summary Tiles: Mastered, Currently Learning, What to Learn Next, Needs Practice */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-stone-100">
          {/* 1. Mastered */}
          <button
            onClick={() => setFilterStatus(filterStatus === 'mastered' ? 'all' : 'mastered')}
            className={`p-3.5 rounded-xl border text-left transition-all ${
              filterStatus === 'mastered'
                ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200'
                : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Mastered</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <span className="text-xl font-bold text-stone-900 block mt-1">
              {levelProgress.masteredTopics}
            </span>
            <span className="text-xs text-stone-500">Topics verified strong</span>
          </button>

          {/* 2. Currently Learning */}
          <button
            onClick={() => setFilterStatus(filterStatus === 'learning' ? 'all' : 'learning')}
            className={`p-3.5 rounded-xl border text-left transition-all ${
              filterStatus === 'learning'
                ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-200'
                : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">In Progress</span>
              <Zap className="w-4 h-4 text-amber-600" />
            </div>
            <span className="text-xl font-bold text-stone-900 block mt-1">
              {levelProgress.learningTopics}
            </span>
            <span className="text-xs text-stone-500">Actively being studied</span>
          </button>

          {/* 3. What to Learn Next */}
          <div
            onClick={() => {
              if (levelProgress.recommendedNextTopic) {
                handleLaunchTopic(levelProgress.recommendedNextTopic);
              }
            }}
            className="p-3.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100/70 transition-all cursor-pointer text-left group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-800 uppercase tracking-wider">Learn Next</span>
              <Sparkles className="w-4 h-4 text-sky-600" />
            </div>
            <span className="text-sm font-bold text-stone-900 block mt-1 line-clamp-1 group-hover:text-sky-900">
              {levelProgress.recommendedNextTopic?.germanTitle || 'Continue in sequence'}
            </span>
            <span className="text-xs text-sky-700 flex items-center gap-1 mt-0.5">
              <span>Start recommended topic</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>

          {/* 4. Areas Needing Practice */}
          <button
            onClick={() => setFilterStatus(filterStatus === 'needs_practice' ? 'all' : 'needs_practice')}
            className={`p-3.5 rounded-xl border text-left transition-all ${
              filterStatus === 'needs_practice'
                ? 'border-rose-500 bg-rose-50 ring-2 ring-rose-200'
                : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">Needs Practice</span>
              <AlertCircle className="w-4 h-4 text-rose-600" />
            </div>
            <span className="text-xl font-bold text-stone-900 block mt-1">
              {levelProgress.needsPracticeTopics}
            </span>
            <span className="text-xs text-stone-500">
              {levelProgress.needsPracticeTopics > 0 ? 'Recorded weak points' : 'Zero active weak points'}
            </span>
          </button>
        </div>
      </div>

      {/* Curriculum Filter Pills */}
      <div id="curriculum-filters" className="flex items-center justify-between gap-3 flex-wrap">
        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-2 pb-1 max-w-full">
          <button
            id="curriculum-sec-all"
            onClick={() => setActiveSectionFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              activeSectionFilter === 'all'
                ? 'bg-stone-900 text-white shadow-sm'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
            }`}
          >
            All Sections ({allLevelTopics.length})
          </button>

          {CURRICULUM_SECTIONS.map((sec) => {
            const count = allLevelTopics.filter((t) => t.section === sec.id).length;
            const isSelected = activeSectionFilter === sec.id;
            return (
              <button
                key={sec.id}
                id={`curriculum-sec-${sec.id}`}
                onClick={() => setActiveSectionFilter(sec.id)}
                aria-pressed={isSelected}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-stone-900 text-white shadow-sm'
                    : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                }`}
              >
                {getSectionIcon(sec.id)}
                <span>{sec.label}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-stone-700 text-stone-200' : 'bg-stone-100 text-stone-500'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Reset Status Filter if active */}
        {filterStatus !== 'all' && (
          <button
            onClick={() => setFilterStatus('all')}
            className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Clear "{filterStatus}" filter
          </button>
        )}
      </div>

      {/* Ordered Topic List (strictly easier to more advanced) */}
      <div id="curriculum-topics-list" className="space-y-4">
        {displayedTopics.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-8 text-center text-stone-500">
            <p className="text-sm">No topics match the selected filters.</p>
            <button
              onClick={() => {
                setActiveSectionFilter('all');
                setFilterStatus('all');
              }}
              className="mt-3 px-4 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-semibold hover:bg-stone-800"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          displayedTopics.map((topic, index) => {
            const status = curriculumService.getTopicStatus(topic);
            const difficultySublevel = curriculumService.getDifficultySublevel(topic);
            const sectionMeta = CURRICULUM_SECTIONS.find((s) => s.id === topic.section);

            return (
              <div
                key={topic.id}
                id={`curriculum-card-${topic.id}`}
                className={`bg-white border rounded-xl p-5 shadow-sm transition-all hover:border-stone-300 ${
                  status === 'needs_practice'
                    ? 'border-rose-200 bg-rose-50/20'
                    : status === 'mastered'
                    ? 'border-emerald-200'
                    : status === 'up_next'
                    ? 'border-sky-300 ring-1 ring-sky-100'
                    : 'border-stone-200'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Topic Metadata & Details */}
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Step index badge */}
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-stone-100 text-stone-700">
                        Topic {topic.order}
                      </span>

                      {/* Section label */}
                      <span className="flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-stone-100 text-stone-700">
                        {getSectionIcon(topic.section)}
                        <span>{sectionMeta?.label}</span>
                      </span>

                      {/* Status badge */}
                      {getStatusBadge(status)}

                      {/* Adaptive difficulty sublevel indicator */}
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 bg-stone-50 px-2 py-0.5 rounded border border-stone-200">
                        <TrendingUp className="w-3 h-3 text-indigo-500" />
                        <span>Adaptive Sublevel {difficultySublevel}/5</span>
                      </span>
                    </div>

                    {/* Titles */}
                    <div>
                      <h3 className="text-base font-bold text-stone-900">{topic.germanTitle}</h3>
                      <p className="text-xs text-stone-500 font-medium">{topic.title}</p>
                    </div>

                    {/* Pedagogical Description */}
                    <p className="text-xs text-stone-700 leading-relaxed">{topic.description}</p>

                    {/* Authentic Sample Sentence */}
                    <div className="bg-stone-50 border border-stone-200 rounded-lg p-2.5 text-xs">
                      <span className="font-semibold text-stone-800">Example: </span>
                      <span className="font-serif text-stone-900 italic font-medium">"{topic.sampleSentence}"</span>
                      <span className="text-stone-500 block text-[11px] mt-0.5">({topic.sampleTranslation})</span>
                    </div>

                    {/* Learning Goals */}
                    {topic.learningGoals.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-stone-600">
                        <span className="font-semibold text-stone-500">Goals:</span>
                        {topic.learningGoals.map((goal, gIdx) => (
                          <span key={gIdx} className="bg-stone-100 px-2 py-0.5 rounded text-stone-700">
                            • {goal}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Topic Launch Action (Non-restrictive: learner can click any topic!) */}
                  <div className="shrink-0 flex flex-col sm:flex-row lg:flex-col items-end justify-center gap-2">
                    <button
                      id={`curriculum-start-${topic.id}`}
                      onClick={() => handleLaunchTopic(topic)}
                      className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 ${
                        status === 'needs_practice'
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : status === 'mastered'
                          ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                          : status === 'up_next'
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white ring-2 ring-indigo-200'
                          : status === 'learning'
                          ? 'bg-amber-600 hover:bg-amber-700 text-white'
                          : 'bg-stone-900 hover:bg-stone-800 text-white'
                      }`}
                    >
                      <span>
                        {status === 'needs_practice'
                          ? 'Review Weak Point'
                          : status === 'mastered'
                          ? 'Practice Again'
                          : status === 'learning'
                          ? 'Continue Learning'
                          : status === 'up_next'
                          ? 'Start Recommended'
                          : 'Start Topic'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <span className="text-[11px] text-stone-400 text-center w-full">
                      ~{topic.estimatedMinutes} min • Open anytime
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
