import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, Wrench, Sparkles, Layers, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { RELEASE_NOTES, PatchItemType, CURRENT_APP_VERSION } from '../utils/releaseNotes';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
  lastSeenVersion: string | null;
  onMarkSeen: (version: string) => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isOpen,
  onClose,
  lastSeenVersion,
  onMarkSeen
}) => {
  const [selectedVersion, setSelectedVersion] = useState<string>(CURRENT_APP_VERSION);
  const [categoryFilter, setCategoryFilter] = useState<'all' | PatchItemType>('all');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onMarkSeen(CURRENT_APP_VERSION);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onMarkSeen]);

  const activeRelease =
    RELEASE_NOTES.find(r => r.version === selectedVersion) || RELEASE_NOTES[0];

  const filteredItems = activeRelease.items.filter(
    item => categoryFilter === 'all' || item.type === categoryFilter
  );

  const handleConfirmClose = () => {
    onMarkSeen(CURRENT_APP_VERSION);
    onClose();
  };

  const getTypeBadge = (type: PatchItemType) => {
    if (type === 'fix') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70 whitespace-nowrap shrink-0">
          <Wrench className="w-3 h-3" />
          Fix
        </span>
      );
    }
    if (type === 'polish') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70 whitespace-nowrap shrink-0">
          <Layers className="w-3 h-3" />
          Polish
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/70 whitespace-nowrap shrink-0">
        <Sparkles className="w-3 h-3" />
        Feature
      </span>
    );
  };

  const isUnread = lastSeenVersion !== CURRENT_APP_VERSION;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/60 backdrop-blur-xs"
          onClick={handleConfirmClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="whats-new-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden text-left"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    v{CURRENT_APP_VERSION}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Release Notes &amp; Patch History</span>
                  {isUnread && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        New update installed
                      </span>
                    </>
                  )}
                </div>
                <h2
                  id="whats-new-title"
                  className="text-lg font-bold text-slate-900 dark:text-white tracking-tight"
                >
                  What&apos;s New in IT Helpdesk
                </h2>
              </div>

              <button
                type="button"
                onClick={handleConfirmClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                aria-label="Close What's New dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body Split: Release Timeline + Active Patch Notes */}
            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              {/* Release Selector Sidebar */}
              <div className="md:w-56 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto shrink-0">
                {RELEASE_NOTES.map((rel) => {
                  const isActive = rel.version === activeRelease.version;
                  return (
                    <button
                      key={rel.version}
                      type="button"
                      onClick={() => setSelectedVersion(rel.version)}
                      className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer shrink-0 md:w-full ${
                        isActive
                          ? 'bg-white dark:bg-slate-900 border-indigo-500/60 dark:border-indigo-500/50 shadow-xs'
                          : 'bg-transparent border-transparent hover:bg-white/70 dark:hover:bg-slate-900/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            isActive
                              ? 'text-indigo-600 dark:text-indigo-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          v{rel.version}
                        </span>
                        {rel.version === CURRENT_APP_VERSION && (
                          <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Latest
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums whitespace-nowrap">
                        {rel.date}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Release Details */}
              <div className="flex-1 p-6 overflow-y-auto space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                      Version {activeRelease.version}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRelease.date}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {activeRelease.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeRelease.overview}
                  </p>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3 flex-wrap">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                    {(
                      [
                        { id: 'all', label: 'All Changes' },
                        { id: 'fix', label: 'Fixes' },
                        { id: 'polish', label: 'UI Polish' },
                        { id: 'feature', label: 'Features' }
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCategoryFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          categoryFilter === tab.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {/* Patch Items List */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredItems.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                      No changes in this category for v{activeRelease.version}.
                    </div>
                  ) : (
                    filteredItems.map((item, idx) => (
                      <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                        <div className="pt-0.5">{getTypeBadge(item.type)}</div>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {item.area}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {item.summary}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>All updates active for RO-Ahmedabad &amp; Surat desks</span>
              </div>
              <button
                type="button"
                onClick={handleConfirmClose}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Got it</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
