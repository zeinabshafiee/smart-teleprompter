
import time
from faster_whisper import WhisperModel

AUDIO_FILE = "test.wav"

def test_model(model_name):
    print(f"\nLoading {model_name} model...")

    start_load = time.time()

    model = WhisperModel(
        model_name,
        device="cpu",
        compute_type="int8"
    )

    load_time = time.time() - start_load

    print(f"{model_name} loaded in {load_time:.2f} seconds")

    start_transcription = time.time()

    segments, info = model.transcribe(
        AUDIO_FILE,
        language="fa",
        beam_size=5,
        vad_filter=True
    )

    print(f"\nModel: {model_name}")
    print(f"Detected language: {info.language}")

    for segment in segments:
        print(segment.text)

    transcription_time = time.time() - start_transcription

    print(f"\nTranscription time: {transcription_time:.2f} seconds")

if __name__ == "__main__":
    test_model("base")
    test_model("small")
