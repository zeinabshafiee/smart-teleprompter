# Smart Teleprompter 🎙️

An AI-powered smart teleprompter that uses real-time speech recognition to help speakers follow their scripts naturally.

## 🚀 Overview

Smart Teleprompter is a web-based application designed to synchronize spoken words with a presentation script using speech recognition.

The goal is to create a smoother presentation experience by detecting spoken words and tracking progress through the script in real time.

## ✨ Features

- Real-time audio capture from microphone
- Speech-to-text transcription
- Persian language recognition
- WebSocket communication between frontend and backend
- Live display of recognized speech
- Script-based teleprompter interface

## 🛠️ Tech Stack

**Frontend**

- React
- TypeScript
- Vite

**Backend**

- Python
- FastAPI
- WebSocket
- Faster-Whisper
- NumPy

## 📁 Project Structure

```text
smart-teleprompter/
├── backend/
│   └── main.py
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
├── .gitignore
└── README.md
```

## ⚙️ Getting Started

### Prerequisites

- Python 3.11+
- Node.js
- npm

### 1. Clone the repository

```bash
git clone https://github.com/zeinabshafiee/smart-teleprompter.git
cd smart-teleprompter
```

### 2. Set up the backend

```bash
python -m venv .venv
```

Activate the virtual environment:

**Windows PowerShell**

```powershell
.venv\Scripts\Activate.ps1
```

Install backend dependencies:

```bash
pip install fastapi uvicorn faster-whisper numpy
```

Run the backend:

```bash
python -m uvicorn main:app --reload --port 8000 --app-dir backend
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite, usually:

```text
http://localhost:5173
```

## 🧪 Development Status

This project is currently under active development.

Current focus:

- Improving Persian speech recognition accuracy
- Optimizing real-time transcription
- Improving script synchronization
- Refining the user interface and user experience

## 🎯 Project Goal

To build an intelligent teleprompter that follows the speaker's voice and automatically keeps the displayed script synchronized with their speech.

---

Developed as an ongoing AI and web development project.
