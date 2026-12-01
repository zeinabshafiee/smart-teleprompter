import { useEffect, useRef, useState } from "react";
import "./App.css";

type BackendStatus = "checking" | "online" | "offline";

function App() {
  const [script, setScript] = useState(
    "سلام، به تله‌پرامپتر هوشمند خوش آمدید.\n\nاین اولین نسخه از اپلیکیشن ماست. در این پروژه قرار است با استفاده از هوش مصنوعی، گفتار شما را تشخیص دهیم و متن را به صورت هوشمند با صحبت شما هماهنگ کنیم.\n\nهدف ما ساخت یک ابزار حرفه‌ای برای ارائه، سخنرانی و تولید محتواست."
  );

  const [fontSize, setFontSize] = useState(32);
  const [backendStatus, setBackendStatus] = useState<BackendStatus>("checking");
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [recognizedText, setRecognizedText] = useState("");
  const [error, setError] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationRef = useRef<number | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  // بررسی اتصال Backend
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch("http://127.0.0.1:8000/health");

        if (!response.ok) throw new Error("Backend unavailable");

        const data = await response.json();

        setBackendStatus(data.status === "healthy" ? "online" : "offline");
      } catch {
        setBackendStatus("offline");
      }
    };

    checkBackend();
    const interval = window.setInterval(checkBackend, 5000);

    return () => window.clearInterval(interval);
  }, []);

  // توقف کامل میکروفون
  const stopMicrophone = async () => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (audioContextRef.current) {
      await audioContextRef.current.close();
      audioContextRef.current = null;
    }

    setMicActive(false);
    setMicLevel(0);
  };

  // شروع دریافت صدا و سنجش شدت آن
  const startMicrophone = async () => {
    setError("");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("مرورگر از دسترسی میکروفون پشتیبانی نمی‌کند.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      await audioContext.resume();
      // اتصال به WebSocket
      const socket = new WebSocket("ws://127.0.0.1:8000/ws/audio");
      socketRef.current = socket;

      await new Promise<void>((resolve, reject) => {
        socket.onopen = () => {
          console.log("WebSocket connected!");

          socket.send(
            JSON.stringify({
              type: "start",
              sample_rate: audioContext.sampleRate,
            })
          );

          resolve();
        };

        socket.onerror = () => {
          reject(new Error("اتصال WebSocket برقرار نشد."));
        };
      });

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.type === "transcript") {
          setRecognizedText((previous) => previous + " " + data.text);
        }

        if (data.type === "error") {
          setError(data.message);
        }

        console.log("Backend response:", data);
      };

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      // ارسال صدای میکروفون به Backend
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      const mute = audioContext.createGain();

      mute.gain.value = 0;

      source.connect(processor);
      processor.connect(mute);
      mute.connect(audioContext.destination);

      processor.onaudioprocess = (event) => {
        if (socket.readyState !== WebSocket.OPEN) return;

        const audioData = event.inputBuffer.getChannelData(0);
        const audioCopy = new Float32Array(audioData);

        socket.send(audioCopy.buffer);
      };

      processorRef.current = processor;

      analyser.fftSize = 1024;
      source.connect(analyser);

      const samples = new Uint8Array(analyser.fftSize);

      setMicActive(true);

      const measureLevel = () => {
        analyser.getByteTimeDomainData(samples);

        let sum = 0;

        for (const sample of samples) {
          const value = (sample - 128) / 128;
          sum += value * value;
        }

        const rms = Math.sqrt(sum / samples.length);
        const percentage = Math.min(100, Math.round(rms * 350));

        setMicLevel(percentage);

        animationRef.current = requestAnimationFrame(measureLevel);
      };

      measureLevel();
    } catch (err) {
      await stopMicrophone();

      if (err instanceof DOMException) {
        if (err.name === "NotAllowedError") {
          setError("اجازه دسترسی به میکروفون داده نشد.");
        } else if (err.name === "NotFoundError") {
          setError("هیچ میکروفونی پیدا نشد.");
        } else {
          setError(err.message);
        }
      } else {
        setError(err instanceof Error ? err.message : "خطای ناشناخته");
      }
    }
  };

  // پاکسازی هنگام خروج از صفحه
  useEffect(() => {
    return () => {
      if (animationRef.current !== null) {
        cancelAnimationFrame(animationRef.current);
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());

      if (audioContextRef.current) {
        void audioContextRef.current.close();
      }
    };
  }, []);

  const wordCount = script.trim() ? script.trim().split(/\s+/).length : 0;
  const testWebSocket = () => {
    console.log("Trying to connect...");

    const socket = new WebSocket("ws://127.0.0.1:8000/ws/audio");

    socket.onopen = () => {
      console.log("WebSocket connected!");
      socket.send(
        JSON.stringify({
          type: "start",
          sample_rate: 48000,
        })
      );
    };

    socket.onmessage = (event) => {
      console.log("Backend response:", event.data);
    };

    socket.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    socket.onclose = (event) => {
      console.log("WebSocket closed:", event.code, event.reason);
    };
  };
  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">T</div>
          <div>
            <h1>Smart Teleprompter</h1>
            <span>AI-powered speech tracking</span>
          </div>
        </div>

        <div className="status">
          <span
            className="status-dot"
            style={{
              background:
                backendStatus === "online"
                  ? "#38d6a0"
                  : backendStatus === "offline"
                  ? "#ef5268"
                  : "#e6b94c",
            }}
          />
          Backend: {backendStatus}
        </div>
      </header>

      <section className="workspace">
        <aside className="editor-panel">
          <div className="panel-heading">
            <h2>Script Editor</h2>
            <span>YOUR SCRIPT</span>
          </div>

          <textarea
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder="متن سخنرانی خود را اینجا وارد کنید..."
            dir="auto"
          />

          <div className="editor-footer">
            <span>{wordCount} words</span>
            <span>Local script</span>
          </div>
        </aside>

        <section className="teleprompter-panel">
          <div className="panel-heading">
            <div>
              <h2>Teleprompter</h2>
              <span>LIVE READING VIEW</span>
            </div>

            <span className="mode-label">SMART MODE</span>
          </div>

          <div className="reading-area" dir="auto">
            <p style={{ fontSize }}>{script || "متن خود را وارد کنید..."}</p>
          </div>

          <div className="controls">
            <div className="font-control">
              <label>Font size</label>
              <input
                type="range"
                min="20"
                max="60"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
              />
              <span>{fontSize}px</span>
            </div>
          </div>

          <div className="mic-test">
            <div className="mic-heading">
              <div>
                <strong>Microphone Test</strong>
                <p>
                  {micActive
                    ? "میکروفون فعال است؛ صحبت کن."
                    : "برای تست دریافت صدا دکمه را بزن."}
                </p>
              </div>

              <span className={micActive ? "mic-on" : "mic-off"}>
                {micActive ? "LIVE" : "OFF"}
              </span>
            </div>

            <div className="mic-meter">
              <div
                className="mic-meter-fill"
                style={{ width: `${micLevel}%` }}
              />
            </div>

            <div className="mic-footer">
              <span>Input level</span>
              <span>{micLevel}%</span>
            </div>

            {error && <p className="mic-error">{error}</p>}

            <button
              className={micActive ? "stop-button" : "start-button"}
              onClick={micActive ? stopMicrophone : startMicrophone}
            >
              {micActive ? "Stop microphone" : "Test microphone"}
            </button>
            <button
              type="button"
              className="start-button"
              onClick={testWebSocket}
            >
              Test WebSocket
            </button>
          </div>
          <div className="recognized-box">
            <h3>متن تشخیص‌داده‌شده:</h3>
            <p>{recognizedText || "هنوز صدایی تشخیص داده نشده..."}</p>
          </div>
        </section>
      </section>

      <footer className="bottom-bar">
        <span>SMART TELEPROMPTER · VERSION 0.1.0</span>
        <span>
          {backendStatus === "online"
            ? "Backend connected"
            : "Waiting for backend"}
        </span>
      </footer>
    </main>
  );
}

export default App;
