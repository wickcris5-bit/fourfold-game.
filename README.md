# Fourfold — online friends trick-taking game

A private-room, four-player, 2-vs-2 trick-taking game built with Node.js, Express and Socket.IO. No accounts or real-money features.

## Requirements
- Node.js 18 or newer
- npm

## Run locally
```bash
npm install
npm start
```
Open http://localhost:3000 in four browser tabs/devices. One player chooses **Create a room** and shares the five-character room code; the other three choose **Join room**. The game begins automatically when all four seats are filled.

## Deploy for friends in different locations
Deploy this project to any Node.js host that supports persistent WebSocket connections (for example Render, Railway, Fly.io, or a VPS).
1. Upload the project or connect its Git repository.
2. Set the build/install command to `npm install`.
3. Set the start command to `npm start`.
4. Ensure the host forwards its assigned `PORT` environment variable and supports Socket.IO/WebSockets.
5. Share the public HTTPS URL with friends. One player creates a room and shares the room code.

Do not use a static-only host: the Node server must stay running. For multiple server instances, add a shared Socket.IO adapter and shared room state store; this starter runs as one server process.

## Rules implemented
- Exactly four seats; teams are opposite: seats 1 & 3 vs seats 2 & 4.
- Standard 52-card deck, 13 cards per player. Rank order A high through 2 low.
- Bids are submitted in dealing/seat order, 0–13. Highest bid wins; ties go to the first player who made that high bid. The high bidder chooses trump.
- Seat 1 leads the first trick. Players must follow suit if able. Trump wins; otherwise highest card in the lead suit wins.
- A player claims a set by winning two consecutive tricks personally. A teammate winning the next trick does not complete the set. The next trick winner becomes the player eligible to claim the next set.
- Team tricks and sets are displayed separately.

## Scoring configuration
Edit `config.js` and restart the server:
- `madeBidPointsPerTrick`: points awarded per trick to the bidding team if its team trick total meets/exceeds the bid.
- `failedBidPenaltyPerTrickShort`: points deducted per trick below the bid.
- `pointsPerSet`: optional bonus per claimed set (defaults to 0).

Example: with the defaults, a bidding team that bids 8 and wins 9 tricks earns 9 points; if it wins 6, it loses 2 points. Set count remains visible regardless of its point value.

## Notes / current scope
- Room state and scores live in server memory. Restarting the server clears active rooms.
- A disconnected seat remains reserved; refresh/reconnect handling and host migration are not included in this starter.
- New round keeps cumulative scores; Rematch resets scores.
- This is a playable starter, not a hardened production service. Add persistence, rate limiting, reconnect tokens, and automated tests before operating at large scale.


## Install on phones
This project includes a Progressive Web App manifest, app icons, and a service worker. After deploying it to an HTTPS URL:
- **iPhone/iPad (Safari):** open the game URL, tap Share, choose **Add to Home Screen**, then tap Add.
- **Android (Chrome):** open the game URL, tap the browser menu, choose **Install app** or **Add to Home screen**.
The game still requires an internet connection for live multiplayer. The service worker only caches the app shell; it does not make multiplayer work offline.
