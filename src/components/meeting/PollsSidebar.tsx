"use client";

import { useState } from "react";
import { BarChart3, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { MeetingPoll } from "@/components/meeting/types";

export interface PollsSidebarProps {
  polls: MeetingPoll[];
  localIdentity: string;
  isHost: boolean;
  onCreatePoll: (question: string, options: string[]) => void;
  onVotePoll: (pollId: string, optionId: string) => void;
  onClosePoll: (pollId: string) => void;
  onClose: () => void;
}

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

export function PollsSidebar({
  polls,
  localIdentity,
  isHost,
  onCreatePoll,
  onVotePoll,
  onClosePoll,
  onClose,
}: PollsSidebarProps) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);

  const trimmedQuestion = question.trim();
  const validOptions = options
    .map((option) => option.trim())
    .filter((option) => option.length > 0);
  const canLaunch =
    trimmedQuestion.length > 0 &&
    validOptions.length >= MIN_OPTIONS &&
    validOptions.length <= MAX_OPTIONS;

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) =>
      prev.map((opt, idx) => (idx === index ? value : opt))
    );
  };

  const handleAddOption = () => {
    setOptions((prev) => (prev.length < MAX_OPTIONS ? [...prev, ""] : prev));
  };

  const handleRemoveOption = (index: number) => {
    setOptions((prev) =>
      prev.length > MIN_OPTIONS ? prev.filter((_, idx) => idx !== index) : prev
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canLaunch) return;
    onCreatePoll(trimmedQuestion, validOptions);
    setQuestion("");
    setOptions(["", ""]);
  };

  return (
    <div className="fixed inset-0 w-full md:static md:w-80 h-full bg-slate-900 md:border-l border-slate-800 flex flex-col z-40">
      <div className="p-4 border-b border-slate-850 flex items-center justify-between">
        <h3 className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
          <BarChart3 className="h-4 w-4 text-blue-500" />
          Polls
        </h3>
        <Button
          type="button"
          onClick={onClose}
          variant="ghost"
          aria-label="Close polls"
          className="text-slate-500 hover:text-slate-300 p-1 h-fit"
        >
          Close
        </Button>
      </div>

      {isHost && (
        <form
          onSubmit={handleSubmit}
          className="p-4 border-b border-slate-800 space-y-3 bg-slate-900/60"
        >
          <div>
            <label
              htmlFor="poll-question-input"
              className="block text-xs font-semibold text-slate-300 mb-1.5"
            >
              Create Poll
            </label>
            <input
              id="poll-question-input"
              type="text"
              aria-label="Poll question"
              placeholder="Ask a question..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-2">
            {options.map((option, index) => (
              <div key={index} className="flex items-center gap-1.5">
                <input
                  type="text"
                  aria-label={`Option ${index + 1}`}
                  placeholder={`Option ${index + 1}`}
                  value={option}
                  onChange={(e) => handleOptionChange(index, e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
                {options.length > MIN_OPTIONS && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove option ${index + 1}`}
                    onClick={() => handleRemoveOption(index)}
                    className="h-8 w-8 text-slate-400 hover:text-red-400 hover:bg-slate-800 shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {options.length < MAX_OPTIONS ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddOption}
                className="text-xs text-slate-300 hover:text-white hover:bg-slate-800 h-8 px-2.5"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add option
              </Button>
            ) : (
              <span />
            )}

            <Button
              type="submit"
              size="sm"
              disabled={!canLaunch}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold h-8 px-3 rounded-lg disabled:opacity-50"
            >
              Launch Poll
            </Button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {polls.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 pt-12">
            <BarChart3 className="h-8 w-8 text-slate-700 mb-2" />
            <p className="text-xs">No polls yet.</p>
          </div>
        ) : (
          polls.map((poll) => {
            const voteValues = Object.values(poll.votes);
            const totalVotes = Object.keys(poll.votes).length;
            const userVoteOptionId = poll.votes[localIdentity];
            const hasVoted = Boolean(userVoteOptionId);

            return (
              <div
                key={poll.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-slate-100 break-words">
                      {poll.question}
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
                    </p>
                  </div>
                  {poll.isClosed && (
                    <Badge
                      variant="secondary"
                      className="bg-slate-800 text-slate-300 border-slate-700 shrink-0 text-[10px]"
                    >
                      Closed
                    </Badge>
                  )}
                </div>

                <div className="space-y-2">
                  {poll.options.map((option) => {
                    const optionVotes = voteValues.filter(
                      (v) => v === option.id
                    ).length;
                    const percentage =
                      totalVotes > 0
                        ? Math.round((optionVotes / totalVotes) * 100)
                        : 0;
                    const isSelected = userVoteOptionId === option.id;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={poll.isClosed || hasVoted}
                        onClick={() => onVotePoll(poll.id, option.id)}
                        className={`relative w-full overflow-hidden rounded-lg border text-left transition-colors ${
                          isSelected
                            ? "border-emerald-500/60 bg-slate-900"
                            : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                        } disabled:cursor-default`}
                      >
                        <div
                          className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                            isSelected
                              ? "bg-emerald-500/20"
                              : "bg-blue-500/15"
                          }`}
                          style={{ width: `${percentage}%` }}
                        />
                        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <span className="font-medium text-slate-100 break-words">
                            {option.text}
                          </span>
                          <span className="text-slate-300 font-semibold shrink-0 tabular-nums">
                            {optionVotes} ({percentage}%)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {isHost && !poll.isClosed && (
                  <div className="flex justify-end pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onClosePoll(poll.id)}
                      className="text-xs text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 h-7 px-2.5"
                    >
                      Close Poll
                    </Button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
