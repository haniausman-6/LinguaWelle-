import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ChartNoAxesCombined, ChevronRight, ClipboardCheck, Compass, FileText, Flower2, Headphones, Home, Layers, Menu, MessageCircle, PenLine, Search, Sparkles, SpellCheck, Waves, X } from 'lucide-react';
import type { CEFRLevel } from '../types.ts';
import { ACTIVITY_LABELS, type ActivityType } from '../services/navigation.ts';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog.ts';
import { BrandMark } from './BrandMark.tsx';
import { LevelSelector } from './LevelSelector.tsx';

const GROUPS = [
  { title: 'Your study space', items: [{ id: 'dashboard', icon: Home }, { id: 'curriculum', icon: Compass }] },
  { title: 'Learn', items: [{ id: 'vocabulary', icon: Layers }, { id: 'grammar', icon: BookOpen }, { id: 'reading', icon: FileText }, { id: 'listening', icon: Headphones }] },
  { title: 'Put it into practice', items: [{ id: 'exercises', icon: SpellCheck }, { id: 'daily-adaptive', icon: Sparkles }, { id: 'test', icon: ClipboardCheck }, { id: 'dialogue', icon: MessageCircle }, { id: 'writing', icon: PenLine }] },
  { title: 'Keep growing', items: [{ id: 'revision', icon: Waves }, { id: 'progress', icon: ChartNoAxesCombined }] },
] as const;

interface Props {
  activity: ActivityType;
  level: CEFRLevel;
  onNavigate: (activity: ActivityType) => void;
  onLevelChange: (level: CEFRLevel) => void;
  onSearch: () => void;
  children: ReactNode;
}

export function AppShell({ activity, level, onNavigate, onLevelChange, onSearch, children }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  useAccessibleDialog(menuOpen, () => setMenuOpen(false), 'mobile-navigation-dialog');
  useEffect(() => { setMenuOpen(false); }, [activity]);
  useEffect(() => {
    document.title = `${activity === 'dashboard' ? 'Learn German, beautifully' : ACTIVITY_LABELS[activity]} · LinguaWelle`;
  }, [activity]);
  const go = (target: ActivityType) => { setMenuOpen(false); onNavigate(target); };
  const navigation = (mobile: boolean) => <nav aria-label={mobile ? 'All learning sections' : 'Primary navigation'} className="lw-sidebar-nav">
    {GROUPS.map(group => <div className="lw-nav-group" key={group.title}>
      <p className="lw-nav-group-label">{group.title}</p>
      {group.items.map(({ id, icon: Icon }) => <a key={id} href={`#/${id}`} onClick={event => { event.preventDefault(); go(id); }} aria-current={activity === id ? 'page' : undefined} className={`lw-nav-link ${activity === id ? 'is-active' : ''}`}>
        <Icon size={18} aria-hidden="true" strokeWidth={1.7}/><span>{id === 'test' ? `${level} practice tests` : ACTIVITY_LABELS[id]}</span>{activity === id && <span className="lw-nav-dot" aria-hidden="true"/>}
      </a>)}
    </div>)}
  </nav>;

  return <div className="lw-app-shell" id="german-tutor-app">
    <a className="lw-skip-link" href="#learning-content" onClick={event => { event.preventDefault(); document.getElementById('learning-content')?.focus(); }}>Skip to learning content</a>
    <aside className="lw-sidebar">
      <a className="lw-sidebar-brand" href="#/dashboard" aria-label="LinguaWelle homepage" onClick={event => { event.preventDefault(); go('dashboard'); }}><BrandMark/></a>
      {navigation(false)}
      <div className="lw-sidebar-note"><Flower2 size={23} strokeWidth={1.3} aria-hidden="true"/><p>A little practice.<br/><span>A world of possibility.</span></p></div>
    </aside>
    <div className="lw-workspace">
      <header className="lw-topbar" id="app-header">
        <a className="lw-mobile-brand" href="#/dashboard" aria-label="LinguaWelle homepage" onClick={event => { event.preventDefault(); go('dashboard'); }}><BrandMark compact/></a>
        <div className="lw-breadcrumb">
          <button onClick={() => go('dashboard')} aria-label="Return to homepage"><Home size={17}/></button><ChevronRight size={14} aria-hidden="true"/><span>{activity === 'test' ? `${level} practice tests` : ACTIVITY_LABELS[activity]}</span>
        </div>
        <div className="lw-topbar-actions">
          <LevelSelector currentLevel={level} onSelectLevel={onLevelChange}/>
          <button className="lw-icon-button" aria-label="Search lessons and vocabulary" onClick={onSearch} title="Search · Ctrl/⌘ K"><Search size={19}/></button>
          <button className="lw-icon-button lw-menu-toggle" onClick={() => setMenuOpen(true)} aria-label="Open all learning sections" aria-expanded={menuOpen} aria-controls="mobile-navigation-dialog"><Menu size={20}/></button>
        </div>
      </header>
      <div id="learning-content" tabIndex={-1} className={`lw-main-content lw-page-${activity}`} role="main" aria-label={ACTIVITY_LABELS[activity]} key={activity}>
        {activity !== 'dashboard' && <div className="lw-mobile-breadcrumb"><button onClick={() => go('dashboard')}><ArrowLeft size={15}/>Home</button><span>{activity === 'test' ? `${level} practice tests` : ACTIVITY_LABELS[activity]}</span></div>}
        {children}
      </div>
      <nav className="lw-mobile-tabs" aria-label="Mobile quick navigation">
        {([{ id: 'dashboard', label: 'Home', icon: Home }, { id: 'curriculum', label: 'Learn', icon: BookOpen }, { id: 'daily-adaptive', label: 'Practice', icon: Sparkles }, { id: 'progress', label: 'Progress', icon: ChartNoAxesCombined }] as const).map(({ id, label, icon: Icon }) => <a href={`#/${id}`} key={id} onClick={event => { event.preventDefault(); go(id); }} aria-current={activity === id ? 'page' : undefined}><Icon size={20} aria-hidden="true"/><span>{label}</span></a>)}
        <button onClick={() => setMenuOpen(true)} aria-label="More learning sections" aria-expanded={menuOpen}><Menu size={20}/><span>More</span></button>
      </nav>
    </div>
    {menuOpen && <div className="lw-drawer-overlay" onClick={() => setMenuOpen(false)}>
      <aside id="mobile-navigation-dialog" role="dialog" aria-modal="true" aria-label="Learning navigation" className="lw-drawer" onClick={event => event.stopPropagation()}>
        <div className="lw-drawer-header"><BrandMark/><button className="lw-icon-button" onClick={() => setMenuOpen(false)} aria-label="Close learning menu"><X size={20}/></button></div>
        {navigation(true)}
        <button className="lw-drawer-search" onClick={() => { setMenuOpen(false); onSearch(); }}><Search size={18}/>Find a lesson or word<ArrowRight size={16}/></button>
      </aside>
    </div>}
  </div>;
}
