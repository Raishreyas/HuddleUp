"use client";

import {
  VideoTrack,
  isTrackReference,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import { MicOff, Monitor, Users2 } from "lucide-react";
import { getInitials } from "@/components/meeting/types";

interface CameraOffTileProps {
  name: string;
  compact?: boolean;
}

function isVideoActive(track: TrackReferenceOrPlaceholder): boolean {
  return (
    isTrackReference(track) &&
    !track.publication.isMuted &&
    track.participant.isCameraEnabled !== false
  );
}

export function CameraOffTile({ name, compact = false }: CameraOffTileProps) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-slate-950">
      <div
        className={`flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 font-semibold text-slate-200 ${
          compact ? "h-10 w-10 text-xs" : "h-16 w-16 text-lg"
        }`}
      >
        {getInitials(name)}
      </div>
    </div>
  );
}

interface VideoGridProps {
  cameraTracks: TrackReferenceOrPlaceholder[];
  screenShareTracks: TrackReferenceOrPlaceholder[];
  localIdentity?: string;
  userName: string;
}

export function VideoGrid({
  cameraTracks,
  screenShareTracks,
  localIdentity,
  userName,
}: VideoGridProps) {
  const remoteTracks = cameraTracks.filter(
    (t) => t.participant.identity !== localIdentity
  );
  const selfTrack = cameraTracks.find(
    (t) => t.participant.identity === localIdentity
  );

  const remoteCount = remoteTracks.length;
  let gridColsClass = "grid-cols-1";
  if (remoteCount === 1) gridColsClass = "grid-cols-1 sm:grid-cols-2";
  else if (remoteCount === 2) gridColsClass = "grid-cols-1 sm:grid-cols-2";
  else if (remoteCount >= 3 && remoteCount <= 5)
    gridColsClass = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  else if (remoteCount >= 6)
    gridColsClass = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

  const isSomeoneSharing = screenShareTracks.length > 0;
  const activeShareTrack = screenShareTracks[0];

  return (
    <div className="flex-1 flex items-center justify-center relative w-full overflow-hidden min-h-0">
      {isSomeoneSharing ? (
        /* SCREEN SHARE LAYOUT: Screen share center, participants horizontal below */
        <div className="flex flex-col w-full h-full gap-2 sm:gap-4">
          <div className="flex-1 min-h-0 bg-slate-900 border border-slate-850 rounded-2xl overflow-hidden relative group">
            {activeShareTrack && isTrackReference(activeShareTrack) && (
              <VideoTrack
                trackRef={activeShareTrack}
                className="object-contain w-full h-full"
              />
            )}
            <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 bg-slate-950/80 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-white z-10 flex items-center gap-1 max-w-[calc(100%-1.5rem)] truncate">
              <Monitor className="h-3.5 w-3.5 text-blue-500 animate-pulse flex-shrink-0" />
              <span className="truncate">
                {activeShareTrack?.participant.name || "Participant"} is sharing
                screen
              </span>
            </div>
          </div>

          {/* Row of participants below screen share */}
          <div className="h-24 sm:h-36 flex flex-row gap-2 sm:gap-3 overflow-x-auto py-1 flex-shrink-0">
            {cameraTracks.map((track) => (
              <div
                key={track.participant.identity}
                className="h-full aspect-video flex-shrink-0 bg-slate-900 border border-slate-850 rounded-xl overflow-hidden relative group"
              >
                {isVideoActive(track) && isTrackReference(track) ? (
                  <VideoTrack
                    trackRef={track}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <CameraOffTile
                    name={track.participant.name || "Participant"}
                    compact
                  />
                )}
                <div className="absolute bottom-2 left-2 bg-slate-950/70 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] text-white truncate max-w-[120px]">
                  {track.participant.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* STANDARD GRID LAYOUT */
        <div className="w-full h-full relative">
          {remoteTracks.length === 0 ? (
            /* ALONE STATE */
            <div className="w-full h-full flex flex-col items-center justify-center border border-slate-900 rounded-2xl bg-slate-900/10 text-slate-400 p-4 text-center">
              <Users2 className="h-10 w-10 sm:h-12 sm:w-12 text-slate-600 mb-3" />
              <p className="font-semibold text-sm sm:text-base text-slate-300">
                You are the only one here
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Share the room ID with others to start the huddle.
              </p>

              {/* Local preview centered if alone */}
              {selfTrack && (
                <div className="w-full max-w-xs sm:max-w-sm aspect-video bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mt-4 sm:mt-6 relative shadow-2xl">
                  {isVideoActive(selfTrack) && isTrackReference(selfTrack) ? (
                    <VideoTrack
                      trackRef={selfTrack}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <CameraOffTile name={userName} />
                  )}
                  <div className="absolute bottom-3 left-3 bg-slate-950/70 backdrop-blur-sm px-2.5 py-1 rounded text-xs text-white">
                    {userName} (Self)
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* PARTICIPANTS GRID */
            <div
              className={`grid ${gridColsClass} gap-2 sm:gap-4 w-full h-full items-center justify-center p-1 overflow-y-auto`}
            >
              {remoteTracks.map((track) => (
                <div
                  key={track.participant.identity}
                  className="aspect-video bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden relative group shadow-lg hover:border-slate-700 transition-all duration-300 w-full"
                >
                  {isVideoActive(track) && isTrackReference(track) ? (
                    <VideoTrack
                      trackRef={track}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <CameraOffTile name={track.participant.name || "Guest"} />
                  )}

                  {/* Name overlay */}
                  <div className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 bg-slate-950/80 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-slate-800 text-xs text-slate-100 flex items-center gap-1">
                    <span className="truncate max-w-[140px] sm:max-w-none">
                      {track.participant.name || "Guest"}
                    </span>
                    {!track.participant.isMicrophoneEnabled && (
                      <MicOff className="h-3 w-3 text-red-500 ml-1 flex-shrink-0" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* PICTURE IN PICTURE SELF-VIEW: Renders in bottom-right corner if others are in the call */}
          {remoteTracks.length > 0 && selfTrack && (
            <div className="absolute bottom-2 right-2 sm:bottom-4 sm:right-4 w-28 sm:w-44 md:w-52 aspect-video bg-slate-900 border-2 border-slate-800 rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl z-30 transition-transform hover:scale-105 duration-300">
              {isVideoActive(selfTrack) && isTrackReference(selfTrack) ? (
                <VideoTrack
                  trackRef={selfTrack}
                  className="object-cover w-full h-full"
                />
              ) : (
                <CameraOffTile name={userName} compact />
              )}
              <div className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 bg-slate-950/80 backdrop-blur-sm px-1.5 sm:px-2 py-0.5 rounded text-[10px] text-white truncate max-w-[calc(100%-0.75rem)]">
                {userName} (Self)
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
