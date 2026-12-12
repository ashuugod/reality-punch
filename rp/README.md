# Reality Punch (core build)
Local: `cd server && npm i && npm start`; `cd client && cp .env.example .env && npm i && npm run dev`. Open http://localhost:5173 in two browser windows (use two cameras/devices — one webcam can't be shared by two tabs in most browsers).
Deploy: server on Render (Node web service, root `server`, start `npm start`, env `CLIENT_ORIGIN=https://your-site.netlify.app`). Client on Netlify (base `client`, env `VITE_SERVER_URL=https://your-render-url`). `netlify.toml` handles /room/CODE routing.
