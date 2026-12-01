
import asyncio
import json
import numpy as np

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel


app = FastAPI(
    title="Smart Teleprompter",
    version="0.3.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


print("Loading Whisper Small model...")

whisper_model = WhisperModel(
    "small",
    device="cpu",
    compute_type="int8"
)

print("Whisper Small is ready!")


@app.get("/")
async def root():
    return {
        "app": "Smart Teleprompter",
        "status": "running"
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}


def transcribe_audio(audio, sample_rate):
    # تبدیل نرخ نمونه‌برداری به 16000 هرتز
    if sample_rate != 16000:
        new_length = int(len(audio) * 16000 / sample_rate)

        if new_length <= 0:
            return ""

        old_positions = np.arange(len(audio))
        new_positions = np.linspace(
            0,
            len(audio) - 1,
            new_length
        )

        audio = np.interp(
            new_positions,
            old_positions,
            audio
        ).astype(np.float32)

    segments, info = whisper_model.transcribe(
        audio,
        language="fa",
        beam_size=5,
        vad_filter=True,
        condition_on_previous_text=False
    )

    text = " ".join(
        segment.text.strip()
        for segment in segments
        if segment.text.strip()
    )

    return text


@app.websocket("/ws/audio")
async def audio_stream(websocket: WebSocket):

    await websocket.accept()

    print("Audio client connected")

    audio_buffer = np.array([], dtype=np.float32)

    sample_rate = 48000
    chunk_seconds = 5
    overlap_seconds = 0.7

    chunk_size = 0
    overlap_size = 0

    try:
        while True:

            message = await websocket.receive()

            # دریافت تنظیمات اولیه
            if message.get("text"):

                data = json.loads(message["text"])

                if data.get("type") == "start":

                    sample_rate = int(
                        data.get("sample_rate", 48000)
                    )

                    if sample_rate <= 0:
                        raise ValueError("Invalid sample rate")

                    chunk_size = sample_rate * chunk_seconds
                    overlap_size = int(
                        sample_rate * overlap_seconds
                    )

                    print(
                        "Audio started:",
                        sample_rate,
                        "Hz"
                    )

                    await websocket.send_json({
                        "type": "ready",
                        "message": "Whisper is ready"
                    })

            # دریافت داده صوتی
            elif message.get("bytes"):

                if chunk_size == 0:
                    continue

                audio_chunk = np.frombuffer(
                    message["bytes"],
                    dtype=np.float32
                ).copy()

                audio_buffer = np.concatenate(
                    (audio_buffer, audio_chunk)
                )

                # پردازش هر بخش 5 ثانیه‌ای
                while len(audio_buffer) >= chunk_size:

                    current_audio = audio_buffer[:chunk_size].copy()

                    audio_buffer = audio_buffer[
                        chunk_size - overlap_size:
                    ]

                    print("Processing audio chunk...")

                    recognized_text = await asyncio.to_thread(
                        transcribe_audio,
                        current_audio,
                        sample_rate
                    )

                    if recognized_text:

                        print("Recognized:", recognized_text)

                        await websocket.send_json({
                            "type": "transcript",
                            "text": recognized_text
                        })
    except WebSocketDisconnect:
        print("Audio client disconnected normally")

    except RuntimeError as error:
        if "disconnect" in str(error).lower():
            print("WebSocket disconnected normally")
        else:
            print("Audio runtime error:", error)

    except Exception as error:
        print("Audio error:", error)

        try:
            await websocket.send_json({
                "type": "error",
                "message": str(error)
            })
        except Exception:
            pass

    finally:
        print("Audio session finished")