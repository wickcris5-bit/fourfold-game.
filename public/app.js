const socket=io();let state=null;
const $=id=>document.getElementById(id);
function name(){return $("name").value.trim()||"Player"}
$("create").onclick=()=>socket.emit("createRoom",{name:name()});
$("join").onclick=()=>socket.emit("joinRoom",{code:$("roomInput").value,name:name()});
$("roomInput").addEventListener("input",e=>e.target.value=e.target.value.toUpperCase());
$("copy").onclick=()=>navigator.clipboard?.writeText(state?.code||"");
$("newRound").onclick=()=>socket.emit("newRound");
$("rematch").onclick=()=>socket.emit("rematch");
socket.on("errorMessage",m=>$("lobbyError").textContent=m);
socket.on("state",s=>{state=s;render()});
function render(){
 $("lobby").classList.add("hidden");$("game").classList.remove("hidden");
 $("roomBadge").textContent=`ROOM ${state.code}`;$("roomCode").textContent=state.code;$("round").textContent=`Round ${state.round}`;
 $("score0").textContent=state.scores[0];$("score1").textContent=state.scores[1];
 $("team0").textContent=`${state.teamTricks[0]} tricks · ${state.teamSets[0]} sets`;
 $("team1").textContent=`${state.teamTricks[1]} tricks · ${state.teamSets[1]} sets`;
 $("trump").textContent=state.trump||"—";
 const my=state.viewer, order=[(my+2)%4,(my+3)%4,(my+1)%4,my];
 const ids=["seat2","seat3","seat1","seat0"];
 order.forEach((idx,n)=>{const p=state.players[idx],el=$(ids[n]);el.querySelector("b").textContent=p?(p.name+(p.isYou?" (you)":"")):"Waiting...";el.querySelector("small").textContent=`TEAM ${idx%2+1}${!p?" · OPEN":""}`;el.classList.toggle("active",idx===state.currentTurn&&state.phase==="playing");el.querySelector(".cardback").textContent=p?(idx===my?`${state.hand.length} cards`:"▧ ▧ ▧"):"";});
 $("status").textContent=state.message;
 $("trick").innerHTML=state.trick.map(x=>`<div class="played ${["♥","♦"].includes(x.card.suit)?"red":""}">${x.card.rank}${x.card.suit}<small>${state.players[x.player]?.name||"Player"}</small></div>`).join("");
 $("bidPanel").classList.add("hidden");$("roundActions").classList.toggle("hidden",state.phase!=="roundOver");
 const panel=$("bidPanel");
 if(state.phase==="bidding"){
  panel.classList.remove("hidden");
  if(state.bidTurn===my){panel.innerHTML="<b style='width:100%;text-align:center;font-size:11px'>Choose your bid</b>"+Array.from({length:14},(_,i)=>`<button data-bid="${i}">${i}</button>`).join("");panel.querySelectorAll("[data-bid]").forEach(b=>b.onclick=()=>socket.emit("bid",Number(b.dataset.bid)));}
  else panel.innerHTML=`<small>Waiting for ${state.players[state.bidTurn]?.name||"player"} to bid…</small>`;
 }else if(state.phase==="trump"&&state.highestBid?.player===my){
  panel.classList.remove("hidden");panel.innerHTML="<b style='width:100%;text-align:center;font-size:11px'>You won the bid. Choose trump.</b>"+["♠","♥","♦","♣"].map(s=>`<button data-suit="${s}">${s}</button>`).join("");panel.querySelectorAll("[data-suit]").forEach(b=>b.onclick=()=>socket.emit("chooseTrump",b.dataset.suit));
 }else if(state.phase==="trump"){panel.classList.remove("hidden");panel.innerHTML=`<small>Waiting for ${state.players[state.highestBid.player].name} to choose trump…</small>`;}
 else if(state.phase==="roundOver"){panel.classList.remove("hidden");panel.innerHTML=`<b>${state.message}</b>`;}
 $("turnLabel").textContent=state.phase==="playing"?(state.currentTurn===my?"YOUR TURN":"Waiting for your turn"):"";
 $("hand").innerHTML=state.hand.map(c=>`<button class="playing-card ${["♥","♦"].includes(c.suit)?"red":""}" data-card="${c.id}" ${state.phase!=="playing"||state.currentTurn!==my?"disabled":""}><span>${c.rank}</span><span>${c.suit}</span></button>`).join("");
 $("hand").querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>socket.emit("playCard",b.dataset.card));
}