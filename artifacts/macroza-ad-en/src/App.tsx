import MotionTemplate from '@/components/video/MotionTemplate';
import VideoTemplate from '@/components/video/VideoTemplate';
import { WorkspaceControlledVideo } from '@/lib/video';

export default function App() {
  const isMotionPath = window.location.pathname.replace(/\/+$/, '').endsWith('/motion');
  const Film = isMotionPath ? MotionTemplate : VideoTemplate;

  return (
    <WorkspaceControlledVideo key={isMotionPath ? 'motion-film' : 'english-overview'}>
      <Film />
    </WorkspaceControlledVideo>
  );
}
