import Landing from './components/Landing';
import DemoApp from './components/DemoApp';
import { useLandingEffects } from './hooks/useLandingEffects';

export default function App() {
  useLandingEffects();
  return (
    <>
      <Landing />
      <DemoApp />
    </>
  );
}
