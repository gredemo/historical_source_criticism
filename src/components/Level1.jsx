import React, { useState } from 'react';
import { Check, X, AlertCircle, Lightbulb } from 'lucide-react';
import { trackLevelStarted, trackLevelCompleted, trackWordSelection } from '../analytics';

function Level1({ data, progress, onComplete }) {
  const [currentStep, setCurrentStep] = useState(
    progress.level1_step1 === 'completed' ? 
      (progress.level1_step2 === 'completed' ? 3 : 2) : 1
  );
  const [selectedWords, setSelectedWords] = useState([]);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [attempts, setAttempts] = useState(0);
  const [showAnswers, setShowAnswers] = useState(false);

  const stepData = data[`step${currentStep}`];

  const handleWordClick = (word) => {
    if (selectedWords.includes(word)) {
      setSelectedWords(selectedWords.filter(w => w !== word));
    } else {
      setSelectedWords([...selectedWords, word]);
    }
    setShowFeedback(false);
    setShowAnswers(false);
  };

  const checkAnswer = () => {
    setAttempts(attempts + 1);
    
    const correctWords = stepData.correct_words;
    const foundCorrect = selectedWords.filter(w => 
      correctWords.some(correct => w.toLowerCase().includes(correct.toLowerCase()))
    );
    
    const isSuccess = foundCorrect.length >= stepData.success_threshold;
    
    // För step 1 och 2 - vanlig feedback
    if (currentStep < 3 || !stepData.adaptive_feedback) {
      const feedbackMessages = foundCorrect.map(word => {
        const correctWord = correctWords.find(c => word.toLowerCase().includes(c.toLowerCase()));
        return {
          word,
          message: stepData.feedback[correctWord] || 'Bra valt ord!',
          correct: true
        };
      });

      const missed = correctWords.filter(correct => 
        !selectedWords.some(w => w.toLowerCase().includes(correct.toLowerCase()))
      );

      setFeedback({
        isSuccess,
        foundCorrect: Math.min(foundCorrect.length, correctWords.length),
        total: correctWords.length,
        messages: feedbackMessages,
        missed: missed,
        others: selectedWords.filter(w => !foundCorrect.includes(w)),
        missingFeedback: stepData.missing_feedback
      });
    } 
    // För step 3 - Fungerar för BÅDE Himmler OCH andra källor
else {
  const isHimmler = stepData.correct_words.includes('ärofullt');
  let adaptiveMessage = "";

  if (isHimmler) {
    // Himmlers specifika logik
    const defenseWords = ['ärofullt', 'anständiga', 'moraliska', 'rätten', 'plikten'];
    const warningWords = ['straffas', 'död', 'brutit', 'förbarmande', 'berika', 'felat'];
    
    const hasDefense = foundCorrect.some(w => defenseWords.some(d => w.toLowerCase().includes(d.toLowerCase())));
    const hasWarning = foundCorrect.some(w => warningWords.some(wr => w.toLowerCase().includes(wr.toLowerCase())));
    
    if (hasDefense && hasWarning) adaptiveMessage = stepData.adaptive_feedback.has_both_types;
    else if (hasDefense) adaptiveMessage = stepData.adaptive_feedback.only_defense;
    else if (hasWarning) adaptiveMessage = stepData.adaptive_feedback.only_warning;
    else adaptiveMessage = stepData.adaptive_feedback.too_few;
  } 
  // 🆕 NY KOD: Stöd för andra källors adaptive_feedback
  else if (stepData.adaptive_feedback) {
    // Om källan HAR adaptive_feedback (som Ida), använd den
    if (isSuccess) {
      adaptiveMessage = stepData.adaptive_feedback.has_both_types || 
                       "Utmärkt! Du har hittat de viktigaste nyckelorden.";
    } else {
      // Försök hitta mer specifik feedback baserat på vad som hittades
      const allWords = stepData.correct_words;
      const foundRatio = foundCorrect.length / allWords.length;
      
      if (foundRatio >= 0.5) {
        adaptiveMessage = stepData.adaptive_feedback.only_work || 
                         stepData.adaptive_feedback.only_social || 
                         "Du är på rätt väg! Hitta några fler ord.";
      } else {
        adaptiveMessage = stepData.adaptive_feedback.too_few || 
                         "Du behöver hitta fler ord för att förstå källans kärna.";
      }
    }
  }
  // Fallback om ingen adaptive_feedback finns
  else {
    adaptiveMessage = isSuccess 
      ? "Utmärkt! Du har hittat de viktigaste nyckelorden i källan." 
      : "Du behöver hitta några fler ord för att förstå källans kärna.";
  }

   // Sätt feedback för step 3
  setFeedback({
    isSuccess,
    foundCorrect: Math.min(foundCorrect.length, correctWords.length),
    total: correctWords.length,
    adaptiveMessage: adaptiveMessage
  });
} 

    // Spara ordval till analytics
    trackWordSelection(
      stepData.title,
      `step${currentStep}`,
      selectedWords,
      stepData.correct_words,
      isSuccess,
      attempts
    );

    setShowFeedback(true);
};

  const nextStep = () => {
    const stepKey = `level1_step${currentStep}`;
    trackLevelCompleted(1, currentStep, attempts, true);
    onComplete(stepKey);
    
    if (currentStep < 3) {
      setCurrentStep(currentStep + 1);
      trackLevelStarted(1, currentStep + 1);
    }
    
    setSelectedWords([]);
    setShowFeedback(false);
    setFeedback(null);
    setAttempts(0);
    setShowAnswers(false);
  };

  // Delar upp texten i klickbara bitar. Uttryck i "phrases" hålls ihop som en bit.
  const getTextParts = () => {
    const text = stepData.text_highlight;
    const parts = [];
    let position = 0;

    while (position < text.length) {
      const rest = text.slice(position);
      const phrase = (stepData.phrases || []).find(p => rest.startsWith(p));
      const afterPhrase = phrase ? rest.slice(phrase.length).match(/^\S*/)[0] : '';
      const part = phrase ? phrase + afterPhrase : rest.match(/^\S+/)?.[0];

      if (part) parts.push(part);
      position += part ? part.length : 1;
    }
    return parts;
  };

  // Tar bort punkt och komma när ordet visas utanför texten
  const cleanWord = (word) => word.replace(/[.,;:!?]+$/, '');

  const renderClickableText = () =>
    getTextParts().map((part, index) => (
      <React.Fragment key={index}>
        <span
          onClick={() => handleWordClick(part)}
          className={`clickable-word ${selectedWords.includes(part) ? 'selected' : ''}`}
        >
          {part}
        </span>{' '}
      </React.Fragment>
    ));

  return (
    <div className="space-y-6">
      {/* Vem, när och varför */}
      {currentStep === 1 && (
        <p className="text-lg text-slate-700">{data.intro || data.instruction}</p>
      )}

      {/* Uppgiften */}
      <div>
        <h2 className="text-2xl font-bold text-slate-800">{stepData.title}</h2>
        <p className="mt-2 text-lg text-slate-700">{stepData.instruction}</p>
        <p className="mt-2 text-slate-600">
          {stepData.phrases
            ? 'Klicka i texten. Ord som hör ihop markeras tillsammans. '
            : 'Klicka direkt på orden i texten. '}
          Välj minst {stepData.success_threshold} och tryck sedan på ”Kolla mina val”.
        </p>
      </div>

      {/* Källtext */}
      <div className="source-text-box">
        <p>{renderClickableText()}</p>
      </div>

      {/* Ordförklaringar */}
      {stepData.word_help && (
        <p className="text-sm text-slate-600">{stepData.word_help}</p>
      )}

      {/* Tips som öppnas vid behov */}
      {stepData.hint && (
        <details key={currentStep} className="bg-blue-50 border border-blue-200 rounded-lg p-3">
          <summary className="cursor-pointer font-medium text-blue-900">Behöver du ett tips?</summary>
          <p className="mt-2 text-blue-900">{stepData.hint}</p>
        </details>
      )}

      {/* Selected words */}
      {selectedWords.length > 0 && (
        <div className="bg-white border border-[#e5e0d5] rounded-lg p-4">
          <p className="text-sm font-medium text-slate-800 mb-2">Dina valda ord ({selectedWords.length}):</p>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '8px'}}>
            {selectedWords.map((word, index) => (
              <span 
                key={index}
                className="px-3 py-1 bg-[#fde68a] text-slate-800 rounded-full text-sm font-medium"
              >
                {cleanWord(word)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Feedback */}
      {showFeedback && feedback && (
        <div className={`border-2 rounded-lg p-6 ${
          feedback.isSuccess 
            ? 'bg-[#fefce8] border-[#eab308]' 
            : 'bg-orange-50 border-orange-300'
        }`}>
          <div className="flex items-center gap-2 mb-4">
            {feedback.isSuccess ? (
              <Check className="w-6 h-6 text-[#eab308]" />
            ) : (
              <X className="w-6 h-6 text-orange-600" />
            )}
            <h3 className="text-lg font-bold">
              {feedback.isSuccess 
                ? `Bra jobbat! Du hittade ${feedback.foundCorrect} av ${feedback.total}.`
                : `Du hittade ${feedback.foundCorrect} av ${feedback.total}. Försök igen!`}
            </h3>
          </div>

          {/* Correct selections */}
          {feedback.messages && feedback.messages.length > 0 && (
            <div className="space-y-2 mb-4">
              {feedback.messages.map((msg, index) => (
                <div key={index} className="flex items-start gap-2 bg-white rounded p-3">
                  <Check className="w-5 h-5 text-[#1a1a2e] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-800">”{cleanWord(msg.word)}”</p>
                    <p className="text-sm text-gray-700">{msg.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Adaptive message for step 3 */}
          {feedback.adaptiveMessage && (
            <div className="bg-white rounded p-4 mb-4">
              <p className="text-gray-800">{feedback.adaptiveMessage}</p>
            </div>
          )}

          {/* Valda ord som inte räknades */}
          {feedback.others && feedback.others.length > 0 && (
            <div className="bg-white rounded p-4 mb-4">
              <p className="font-medium text-slate-800 mb-2">Det här var inte vad vi letade efter:</p>
              <ul className="space-y-1 text-sm text-gray-700">
                {feedback.others.map((word, index) => {
                  const comment = stepData.other_feedback?.[cleanWord(word)];
                  return (
                    <li key={index}>”{cleanWord(word)}”{comment && <>. {comment}</>}</li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Det eleven inte hittade, fast svaret är godkänt */}
          {feedback.isSuccess && feedback.missed && feedback.missed.length > 0 && (
            <div className="bg-white rounded p-4">
              <p className="font-medium text-slate-800 mb-2">Du kunde också ha valt:</p>
              <ul className="space-y-1 text-sm text-gray-700">
                {feedback.missed.map((word, index) => (
                  <li key={index}>”{word}”. {stepData.feedback[word]?.replace(/^[^!.]{1,15}! /, '')}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Missed words */}
          {!feedback.isSuccess && feedback.missed && feedback.missed.length > 0 && (
            <div className="bg-white rounded p-4">
              <p className="font-medium text-orange-900 mb-2">Det här missade du:</p>
              <div className="flex flex-wrap gap-2 mb-3">
                {feedback.missed.map((word, index) => (
                  <span 
                    key={index}
                    className="px-3 py-1 bg-orange-200 text-orange-900 rounded-full text-sm"
                  >
                    {word}
                  </span>
                ))}
              </div>
              {feedback.missingFeedback && (
                <p className="text-sm text-gray-700">{feedback.missingFeedback}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Show answers button (after 2 attempts) */}
      {showFeedback && !feedback?.isSuccess && attempts >= 2 && (
        <button
          onClick={() => setShowAnswers(!showAnswers)}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium flex items-center gap-2"
        >
          <Lightbulb className="w-5 h-5" />
          {showAnswers ? 'Dölj rätt svar' : 'Visa rätt svar'}
        </button>
      )}

      {/* Show answers */}
      {showAnswers && (
        <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-6">
          <h4 className="font-bold text-blue-900 mb-3">Rätt svar - så här ska det se ut:</h4>
          <p className="text-sm text-blue-800 mb-4">
            Här är alla nyckelord markerade i texten. Studera dem och försök igen!
          </p>
          <div className="bg-white rounded-lg p-4">
            {getTextParts().map((part, index) => {
              const isCorrect = stepData.correct_words.some(correct =>
                part.toLowerCase().includes(correct.toLowerCase())
              );
              return (
                <React.Fragment key={index}>
                  <span className={isCorrect ? 'bg-[#fde68a] font-bold px-1 rounded' : ''}>{part}</span>{' '}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Buttons */}
      <div className="flex gap-3">
        <button
          onClick={checkAnswer}
          disabled={selectedWords.length === 0}
          className="px-6 py-3 bg-[#1a1a2e] text-[#eab308] rounded-lg hover:bg-[#16213e] transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed font-medium"
        >
          Kolla mina val
        </button>
        
        {showFeedback && feedback?.isSuccess && (
          <button
            onClick={nextStep}
            className="px-6 py-3 bg-[#1a1a2e] text-white rounded-lg hover:bg-[#16213e] transition-colors font-medium"
          >
            {currentStep < 3 ? 'Nästa steg →' : 'Gå till Nivå 2 →'}
          </button>
        )}
        
        {showFeedback && !feedback?.isSuccess && (
          <button
            onClick={() => {
              setShowFeedback(false);
              setSelectedWords([]);
              setShowAnswers(false);
            }}
            className="px-6 py-3 bg-[#92400e] text-white rounded-lg hover:bg-[#78350f] transition-colors font-medium"
          >
            Försök igen
          </button>
        )}
      </div>
    </div>
    );
  }

export default Level1;