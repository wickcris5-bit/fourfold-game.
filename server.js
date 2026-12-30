const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const config = require("./config");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));
app.get("/health", (_, res) => res.json({ ok: true }));

const rooms = new Map();
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];
const rankValue = r => RANKS.indexOf(r);

function code() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i=0;i<config.roomCodeLength;i++) out += chars[crypto.randomInt(chars.length)];
  return out;
}
function deck() {
  return SUITS.flatMap(s => RANKS.map(r => ({ suit:s, rank:r, id:`${s}${r}` })));
}
function shuffle(a) {
  for (let i=a.length-1;i>0;i--) { const j=crypto.randomInt(i+1); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
function teamOf(index) { return index % 2; }
function publicState(room, viewer) {
  return {
    code: room.code, phase: room.phase,
    players: room.players.map((p,i)=>p ? {name:p.name, team:teamOf(i), connected:p.connected, isYou:i===viewer} : null),
    viewer, hand: room.hands[viewer] || [],
    bids: room.bids, bidTurn: room.bidTurn, highestBid: room.highestBid,
    trump: room.trump, currentTurn: room.currentTurn, trick: room.trick,
    leadSuit: room.leadSuit, lastWinner: room.lastWinner,
    teamTricks: room.teamTricks, playerTricks: room.playerTricks,
    teamSets: room.teamSets, scores: room.scores, round: room.round,
    message: room.message, settings: config.scoring
  };
}
function emitRoom(room) {
  room.players.forEach((p,i)=> { if (p) io.to(p.id).emit("state", publicState(room,i)); });
}
function playerIndex(room, socketId) { return room.players.findIndex(p=>p && p.id===socketId); }
function makeRoom(socket, name) {
  let c; do { c=code(); } while(rooms.has(c));
  const room = freshRoom(c);
  room.players[0] = {id:socket.id,name:name || "Player 1",connected:true};
  rooms.set(c,room); socket.join(c); socket.data.room=c;
  return room;
}
function freshRoom(c) {
  return {code:c,players:[null,null,null,null],phase:"lobby",hands:[],bids:[],bidTurn:0,
    highestBid:null,trump:null,currentTurn:0,trick:[],leadSuit:null,lastWinner:null,
    teamTricks:[0,0],playerTricks:[0,0,0,0],teamSets:[0,0],scores:[0,0],
    round:0,message:"Waiting for four players.", previousTrickWinner:null, pendingSetPlayer:null};
}
function startRound(room) {
  const cards=shuffle(deck()); room.round++;
  room.hands=Array.from({length:4},(_,i)=>cards.slice(i*13,(i+1)*13));
  room.hands.forEach(h=>h.sort((a,b)=>SUITS.indexOf(a.suit)-SUITS.indexOf(b.suit)||rankValue(b.rank)-rankValue(a.rank)));
  room.bids=Array(4).fill(null); room.bidTurn=0; room.highestBid=null; room.trump=null;
  room.currentTurn=0; room.trick=[]; room.leadSuit=null; room.lastWinner=null;
  room.teamTricks=[0,0]; room.playerTricks=[0,0,0,0]; room.teamSets=[0,0];
  room.previousTrickWinner=null; room.pendingSetPlayer=null; room.phase="bidding";
  room.message=`Round ${room.round}: bidding starts with ${room.players[0].name}.`;
}
function finishBidding(room) {
  room.phase="trump"; room.message=`${room.players[room.highestBid.player].name} chooses trump.`;
}
function cardWinner(trick, leadSuit, trump) {
  const trumps=trick.filter(x=>x.card.suit===trump);
  const pool=trumps.length ? trumps : trick.filter(x=>x.card.suit===leadSuit);
  return pool.reduce((a,b)=>rankValue(a.card.rank)>rankValue(b.card.rank)?a:b).player;
}
function finishTrick(room) {
  const winner=cardWinner(room.trick,room.leadSuit,room.trump);
  room.teamTricks[teamOf(winner)]++; room.playerTricks[winner]++;
  if (room.pendingSetPlayer===winner) {
    room.teamSets[teamOf(winner)]++;
    room.message=`${room.players[winner].name} won two consecutive tricks and claimed a set!`;
  } else room.message=`${room.players[winner].name} won the trick.`;
  room.pendingSetPlayer=winner; room.previousTrickWinner=winner; room.lastWinner=winner;
  room.trick=[]; room.leadSuit=null;
  if (room.hands.every(h=>h.length===0)) { finishRound(room); return; }
  room.currentTurn=winner; room.phase="playing";
}
function finishRound(room) {
  room.phase="roundOver";
  const bid=room.highestBid, team=teamOf(bid.player), tricks=room.teamTricks[team];
  const delta=tricks>=bid.amount
    ? tricks*config.scoring.madeBidPointsPerTrick
    : -(bid.amount-tricks)*config.scoring.failedBidPenaltyPerTrickShort;
  room.scores[team]+=delta;
  room.scores[0]+=room.teamSets[0]*config.scoring.pointsPerSet;
  room.scores[1]+=room.teamSets[1]*config.scoring.pointsPerSet;
  room.message=`Round complete. Team ${team+1} ${tricks>=bid.amount?"made":"missed"} the ${bid.amount}-trick bid (${tricks} tricks). Team ${team+1}: ${delta>=0?"+":""}${delta} points.`;
}
io.on("connection", socket=>{
  socket.on("createRoom", ({name}={})=>{
    const room=makeRoom(socket,name); emitRoom(room);
  });
  socket.on("joinRoom", ({code:c,name}={})=>{
    c=String(c||"").trim().toUpperCase(); const room=rooms.get(c);
    if(!room) return socket.emit("errorMessage","Room not found.");
    if(room.phase!=="lobby" || room.players.filter(Boolean).length>=4) return socket.emit("errorMessage","This room has already started or is full.");
    if(room.players.some(p=>p && p.id===socket.id)) return;
    const slot=room.players.findIndex(p=>!p);
    room.players[slot]={id:socket.id,name:name||`Player ${slot+1}`,connected:true};
    socket.join(c); socket.data.room=c;
    room.message=`${room.players[slot].name} joined.`;
    if(room.players.every(Boolean)) startRound(room);
    emitRoom(room);
  });
  socket.on("startGame",()=>{
    const room=rooms.get(socket.data.room); if(!room) return;
    if(room.players.every(Boolean) && room.phase==="lobby") startRound(room);
    emitRoom(room);
  });
  socket.on("bid", amount=>{
    const room=rooms.get(socket.data.room), i=room&&playerIndex(room,socket.id);
    if(!room || room.phase!=="bidding" || i!==room.bidTurn || !Number.isInteger(amount)||amount<0||amount>13) return;
    room.bids[i]=amount;
    if(!room.highestBid || amount>room.highestBid.amount) room.highestBid={player:i,amount};
    room.bidTurn++;
    if(room.bidTurn===4) {
      if(!room.highestBid) room.highestBid={player:0,amount:0};
      finishBidding(room);
    } else room.message=`${room.players[room.bidTurn].name} is bidding.`;
    emitRoom(room);
  });
  socket.on("chooseTrump", suit=>{
    const room=rooms.get(socket.data.room), i=room&&playerIndex(room,socket.id);
    if(!room||room.phase!=="trump"||room.highestBid.player!==i||!SUITS.includes(suit)) return;
    room.trump=suit; room.phase="playing"; room.currentTurn=0;
    room.message=`${room.players[i].name} chose ${suit} as trump. ${room.players[0].name} leads.`;
    emitRoom(room);
  });
  socket.on("playCard", id=>{
    const room=rooms.get(socket.data.room), i=room&&playerIndex(room,socket.id);
    if(!room||room.phase!=="playing"||i!==room.currentTurn) return;
    const hand=room.hands[i], idx=hand.findIndex(c=>c.id===id); if(idx<0) return;
    const card=hand[idx];
    if(room.leadSuit && card.suit!==room.leadSuit && hand.some(c=>c.suit===room.leadSuit)) return socket.emit("errorMessage","You must follow the suit led when you can.");
    if(room.trick.length===0) room.leadSuit=card.suit;
    hand.splice(idx,1); room.trick.push({player:i,card});
    if(room.trick.length===4) finishTrick(room);
    else room.currentTurn=(i+1)%4;
    emitRoom(room);
  });
  socket.on("newRound",()=>{
    const room=rooms.get(socket.data.room); if(!room||room.phase!=="roundOver") return;
    startRound(room); emitRoom(room);
  });
  socket.on("rematch",()=>{
    const room=rooms.get(socket.data.room); if(!room) return;
    room.scores=[0,0]; startRound(room); emitRoom(room);
  });
  socket.on("disconnect",()=>{
    const c=socket.data.room, room=rooms.get(c); if(!room) return;
    const i=playerIndex(room,socket.id); if(i>=0) room.players[i].connected=false;
    room.message=`${i>=0?room.players[i].name:"A player"} disconnected.`;
    emitRoom(room);
  });
});
const port=process.env.PORT||3000;
server.listen(port,()=>console.log(`Game server listening on ${port}`));