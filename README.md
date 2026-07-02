# DekaSales — Merged Project

```
DekaSales-Final/
├── website/    ← Public website (React + Vite + Tailwind)
├── system/     ← Employee transaction system (React + Vite + Tailwind)
└── backend/    ← API server (Node.js + Express + MySQL)
```

## How to Run

### Backend
```bash
cd backend
npm install
node server.js
```

### Website (public — http://localhost:3000)
```bash
cd website
npm install
npm start
```

### System (employees — http://localhost:5173)
```bash
cd system
npm install
npm run dev
```

> The **Employee Login** button on the website navbar links directly to the system login at `http://localhost:5173/login`.
