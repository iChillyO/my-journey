/* ============================================
 * Voice Module - My Journey
 * Uses Web Speech API for voice-to-text capture
 * ============================================ */
window.Voice = (function() {
  let recognition = null;
  let isRecording = false;

  function init() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.continuous = true; // keep recording until stopped
      recognition.interimResults = true; // return intermediate results
      recognition.lang = 'en-US'; // Could be dynamic in settings
    } else {
      console.warn('SpeechRecognition API not supported in this browser.');
    }
  }

  function start(onResult, onEnd, onError) {
    if (!recognition) {
      if (onError) onError(new Error('Voice recognition is not supported in this browser.'));
      return;
    }
    
    if (isRecording) {
      stop();
      return;
    }

    isRecording = true;
    let finalTranscript = '';

    recognition.onresult = (event) => {
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      if (onResult) onResult(finalTranscript, interimTranscript);
    };

    recognition.onerror = (event) => {
      console.error('Voice Error:', event.error);
      isRecording = false;
      if (onError) onError(new Error(`Voice error: ${event.error}`));
    };

    recognition.onend = () => {
      isRecording = false;
      if (onEnd) onEnd(finalTranscript);
    };

    recognition.start();
  }

  function stop() {
    if (recognition && isRecording) {
      recognition.stop();
      isRecording = false;
    }
  }

  return {
    init,
    start,
    stop,
    get isRecording() { return isRecording; },
    get isSupported() { return !!recognition; }
  };
})();
