import { DiagramErrorBoundary } from './DiagramErrorBoundary.jsx';
import { DiagramPreview } from './DiagramPreview.jsx';

export function DiagramRenderer({ status, rendered, error, resetKey, onReset }) {
  return (
    <DiagramErrorBoundary resetKey={resetKey} onReset={onReset}>
      <DiagramPreview status={status} rendered={rendered} error={error} />
    </DiagramErrorBoundary>
  );
}
