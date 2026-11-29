import { useCallback, useEffect, useRef, useState } from 'react';
import { SCENE_DURATIONS } from './VideoTemplate';
import VideoTemplate from './VideoTemplate';
import { useSceneControls } from './useSceneControls';

const SCENE_DETAILS: Record<string, { title: string; filePath: string }> = {
  Scene1: { title:'الافتتاح', filePath:'src/components/video/video_scenes/Scene1.tsx' },
  Scene2: { title:'سجل الوجبات', filePath:'src/components/video/video_scenes/Scene2.tsx' },
  Scene3: { title:'تقدير الطعام', filePath:'src/components/video/video_scenes/Scene3.tsx' },
  Scene4: { title:'المكتبة والمقارنة ومساعدة التمرين', filePath:'src/components/video/video_scenes/Scene4.tsx' },
  Scene5: { title:'تفاصيل جلسة التمرين', filePath:'src/components/video/video_scenes/Scene5.tsx' },
  Scene6: { title:'الوصفات والمشاركة', filePath:'src/components/video/video_scenes/Scene6.tsx' },
  Scene7: { title:'المستشار الذكي', filePath:'src/components/video/video_scenes/Scene7.tsx' },
  Scene8: { title:'سجل الماء وملخص اليوم', filePath:'src/components/video/video_scenes/Scene8.tsx' },
  Scene9: { title:'الهوية والخاتمة', filePath:'src/components/video/video_scenes/Scene9.tsx' },
};

function announceSceneSelection(index: number, sceneKeys: string[]) {
  const key = sceneKeys[index];
  const details = SCENE_DETAILS[key];
  if (!details?.filePath) return;
  window.parent.postMessage({
    type:'REPLIT_VIDEO_SCENE_SELECTED',
    payload:{ sceneIndex:index, sceneCount:sceneKeys.length, sceneTitle:details.title || key, filePath:details.filePath, lineNumber:1 },
  }, '*');
}

function formatTime(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;
}

function PlaybackStatus({
  sceneKeys, activeIndex, activeDuration, activeStartTime, totalDuration, tick, paused, onJumpTo,
}: {
  sceneKeys: string[];
  activeIndex: number;
  activeDuration: number;
  activeStartTime: number;
  totalDuration: number;
  tick: number;
  paused: boolean;
  onJumpTo: (index: number) => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const elapsedBase = useRef(0);
  useEffect(() => {
    setElapsed(0);
    elapsedBase.current = 0;
  }, [tick]);
  useEffect(() => {
    if (paused) return;
    const started = performance.now();
    const id = window.setInterval(() => setElapsed(elapsedBase.current + performance.now() - started), 70);
    return () => {
      window.clearInterval(id);
      elapsedBase.current += performance.now() - started;
    };
  }, [tick, paused]);
  const totalElapsed = Math.min(totalDuration, activeStartTime + Math.min(elapsed, activeDuration));
  const progress = activeDuration ? Math.min(1, elapsed / activeDuration) : 0;
  return (
    <>
      <div className="video-progress-segments">
        {sceneKeys.map((key, index) => (
          <button key={key} aria-label={`انتقال إلى المشهد ${index + 1}`} aria-current={index === activeIndex} onClick={() => onJumpTo(index)}>
            <span style={{ width:`${index < activeIndex ? 100 : index === activeIndex ? progress * 100 : 0}%` }} />
          </button>
        ))}
      </div>
      <span className="video-time">{activeIndex + 1}/{sceneKeys.length}</span>
      <span className="video-time video-clock">{formatTime(totalElapsed)} / {formatTime(totalDuration)}</span>
    </>
  );
}

export default function VideoWithControls() {
  const isIframed = typeof window !== 'undefined' && window.self !== window.top;
  const controls = useSceneControls(SCENE_DURATIONS);
  const [muted, setMuted] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [tapPinned, setTapPinned] = useState(false);
  const sensorRef = useRef<HTMLDivElement | null>(null);

  const handleJumpTo = useCallback((index: number) => {
    controls.jumpTo(index);
    announceSceneSelection(index, controls.sceneKeys);
  }, [controls.jumpTo, controls.sceneKeys]);

  useEffect(() => {
    if (!(collapsed && tapPinned)) return;
    const outside = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' && sensorRef.current && !sensorRef.current.contains(event.target as Node)) setTapPinned(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [collapsed, tapPinned]);

  if (!isIframed) return <VideoTemplate />;
  const visible = !collapsed || hovering || tapPinned;
  return (
    <div className="video-controlled-root">
      <VideoTemplate
        key={controls.mountKey}
        durations={controls.durations}
        loop
        paused={controls.paused}
        muted={muted}
        onSceneChange={controls.onSceneChange}
      />
      <div
        ref={sensorRef}
        className="video-control-sensor"
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovering(true); }}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovering(false); }}
        onPointerDown={(event) => { if (event.pointerType !== 'mouse' && collapsed) setTapPinned(true); }}
      >
        <div className="video-control-filler" aria-hidden="true" />
        <div className={`video-control-bar ${visible ? 'is-visible' : ''}`} aria-hidden={!visible}>
          <button onClick={controls.togglePause} aria-label={controls.paused ? 'تشغيل' : 'إيقاف مؤقت'}>{controls.paused ? '▶' : 'Ⅱ'}</button>
          <button onClick={controls.toggleLock} aria-label={controls.locked ? 'إيقاف تكرار المشهد' : 'تكرار المشهد'} aria-pressed={controls.locked}>↻</button>
          <button onClick={() => setMuted((value) => !value)} aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}>{muted ? '×' : '♪'}</button>
          <i aria-hidden="true" />
          <PlaybackStatus
            sceneKeys={controls.sceneKeys}
            activeIndex={controls.activeIndex}
            activeDuration={controls.activeDuration}
            activeStartTime={controls.activeStartTime}
            totalDuration={controls.totalDuration}
            tick={controls.tick}
            paused={controls.paused}
            onJumpTo={handleJumpTo}
          />
          <button onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? 'إظهار عناصر التحكم' : 'إخفاء عناصر التحكم'}>{collapsed ? '⌃' : '⌄'}</button>
        </div>
      </div>
    </div>
  );
}
