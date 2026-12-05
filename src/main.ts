import './styles/main.css';
import { App } from './App';

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  const el = document.getElementById('webgl-error');
  if (el) el.hidden = false;
} else {
  const app = new App();
  // Exposed for debugging and automated browser tests.
  (window as unknown as { orbit: App }).orbit = app;
}
