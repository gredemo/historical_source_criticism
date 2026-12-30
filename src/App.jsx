import React, { useState, useEffect } from "react";
import ProgressTracker from "./components/ProgressTracker.jsx";
import Level1 from "./components/Level1.jsx";
import Level2 from "./components/Level2.jsx";
import Level3 from "./components/Level3.jsx";
import { trackSourceSelected, trackLevelStarted } from './analytics';
import Dashboard from './components/Dashboard.jsx';
import LandingPage from './components/LandingPage.jsx';

import ida1 from "./sources/ida1.json";
import per_nilsson from "./sources/per_nilsson_brev.json";
import bremer1 from "./sources/bremer1.json";
import bremer2 from "./sources/bremer2.json";
import munck_friarbrev_1896 from "./sources/munck_friarbrev_1896.json";
import dagerman from "./sources/dagerman-straff.json";
import himmler from "./sources/himmler-posen.json";
import white from "./sources/white-plundring.json";

function App() {
  const sources = [ida1, per_nilsson, bremer1, bremer2, munck_friarbrev_1896, dagerman, himmler, white].filter(s => s !== undefined);
  
  const [selectedSource, setSelectedSource] = useState(null);
  const [currentLevel, setCurrentLevel] = useState(1);

    // Så ser framstegen ut för en källa man inte har börjat med
  const startProgress = {
    level1_step1: 'unlocked',
    level1_step2: 'locked',
    level1_step3: 'locked',
    level2: 'locked',
    level3: 'locked'
  };

  // Laddar framsteg från webbläsaren, sparade för varje källa för sig
  const [allProgress, setAllProgress] = useState(() => {
    const saved = localStorage.getItem('kallanalys_progress_v2');
    return saved ? JSON.parse(saved) : {};
  });

  // Framstegen för den källa som är öppen just nu
  const progress = allProgress[selectedSource?.id] || startProgress;

  const [showDashboard, setShowDashboard] = useState(false);

  useEffect(() => {
    if (window.location.search.includes('admin')) {
      setShowDashboard(true);
    }
  }, []);

    // Sparar framsteg när de ändras
  useEffect(() => {
    localStorage.setItem('kallanalys_progress_v2', JSON.stringify(allProgress));
  }, [allProgress]);

  // Hoppar till toppen av sidan när eleven går vidare
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [selectedSource, currentLevel, allProgress]);
  
  // Öppnar en källa där eleven slutade sist
  const openSource = (source) => {
    const saved = allProgress[source.id] || startProgress;

    if (saved.level3 === 'completed') {
      // Källan är redan klar: börja om från början
      setAllProgress(prev => ({ ...prev, [source.id]: startProgress }));
      setCurrentLevel(1);
    } else if (saved.level2 === 'completed') {
      setCurrentLevel(3);
    } else if (saved.level1_step3 === 'completed') {
      setCurrentLevel(2);
    } else {
      setCurrentLevel(1);
    }

    setSelectedSource(source);
    trackSourceSelected(source.title);
  };

  // Logik för att låsa upp nästa steg
  const unlockNext = (completedStep) => {
    const steps = ['level1_step1', 'level1_step2', 'level1_step3', 'level2', 'level3'];
    const nextStep = steps[steps.indexOf(completedStep) + 1];

    setAllProgress(prev => {
      const updated = { ...(prev[selectedSource.id] || startProgress), [completedStep]: 'completed' };
      if (nextStep) updated[nextStep] = 'unlocked';
      return { ...prev, [selectedSource.id]: updated };
    });
  };

  const resetProgress = () => {
    if(confirm("Vill du verkligen nollställa alla framsteg?")) {
      localStorage.removeItem('kallanalys_progress_v2');
      window.location.reload();
    }
  };

  if (selectedSource === '__dashboard__') {
    return (
      <div>
        <button 
          onClick={() => setSelectedSource(null)}
          style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 50, padding: '8px 16px', background: '#1f2937', color: 'white', borderRadius: '8px', cursor: 'pointer' }}
        >
          ← Tillbaka
        </button>
        <Dashboard />
      </div>
    );
  }

  // VY 1: MENYN
  if (!selectedSource) {
    return (
      <LandingPage
        sources={sources}
                onSelectSource={openSource}
        allProgress={allProgress}
        onShowDashboard={() => setSelectedSource('__dashboard__')}
        showDashboard={showDashboard}
        onResetProgress={resetProgress}
      />
    );
  }

  // VY 2: ÖVNINGEN
  return (
    <div className="page-container">
  {/* Mini-header inuti övningen */}
  <div className="exercise-header">
    <span>Aktuell källa: {selectedSource.title}</span>
    <button 
      onClick={() => setSelectedSource(null)} 
      className="header-button"
    >
      Avbryt / Till menyn
    </button>
  </div>

  <ProgressTracker progress={progress} currentLevel={currentLevel} />

  <main className="exercise-content">
    <div className="exercise-box">
          {currentLevel === 1 && (
            <Level1 
              data={selectedSource.level1} 
              progress={progress}
              onComplete={(step) => {
                unlockNext(step);
                if (step === 'level1_step3') setCurrentLevel(2);
              }}
            />
          )}
          
          {currentLevel === 2 && (
            <Level2 
              data={selectedSource.level2}
              onComplete={() => {
                unlockNext('level2');
                setCurrentLevel(3);
              }}
            />
          )}
          
          {currentLevel === 3 && (
            <Level3 
              data={selectedSource.level3}
              onComplete={() => unlockNext('level3')}
                            onBackToMenu={() => setSelectedSource(null)}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;