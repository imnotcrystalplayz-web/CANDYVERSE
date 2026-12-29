(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const CANDIES = ["🍓","🍋","🍇","🍊","🫐","🍏"];
  const WORLDS = [
    ["Strawberry Meadows","🍓","Levels 1–20","A sunny meadow of berry bushes."],
    ["Chocolate Kingdom","🍫","Levels 21–40","A delicious kingdom of cocoa."],
    ["Frosting Mountains","🍦","Levels 41–60","Icy peaks and creamy clouds."],
    ["Jelly Jungle","🍬","Levels 61–80","A colourful jungle full of surprises."],
    ["Rainbow Islands","🌈","Levels 81–100","Floating islands in a candy sky."],
    ["Crystal Candy Castle","💎","Levels 101–120","The sweetest castle of them all."]
  ];
  const UPGRADES = [
    {id:"moves",emoji:"➕",name:"Extra Moves",desc:"Start every level with 3 extra moves.",cost:450},
    {id:"magnet",emoji:"🧲",name:"Coin Magnet",desc:"Earn 15% more coins from levels.",cost:700},
    {id:"rainbow",emoji:"🌈",name:"Rainbow Charge",desc:"Start each level with one rainbow boost.",cost:950}
  ];
  const fresh = () => ({level:1,coins:500,stars:0,unlocked:1,upgrades:{moves:0,magnet:0,rainbow:0},decorations:[]});
  let save;
  try { save = {...fresh(),...JSON.parse(localStorage.getItem("candyverse-save")||"{}")}; } catch { save=fresh(); }
  save.upgrades={...fresh().upgrades,...(save.upgrades||{})};
  let board=[],selected=-1,moves=25,score=0,collected=0,goal=20,paused=false,boostUsed=false,gameActive=false,busy=false,pointerStart=null,suppressClickUntil=0;
  const rand=()=>Math.floor(Math.random()*CANDIES.length);
  const saveGame=()=>{localStorage.setItem("candyverse-save",JSON.stringify(save));updateWallet();};
  const updateWallet=()=>{$("coin-count").textContent=save.coins.toLocaleString();$("shop-coins").textContent=save.coins.toLocaleString();};
  const show=id=>{document.querySelectorAll(".screen").forEach(s=>s.classList.add("hidden"));$(id).classList.remove("hidden");};
  const worldIndex=()=>Math.min(5,Math.floor((save.level-1)/20));
  const makeBoard=()=>{
    const b=[];
    for(let i=0;i<64;i++){
      const row=Math.floor(i/8),col=i%8;let v;
      do{v=rand();}while((col>=2&&b[i-1]===v&&b[i-2]===v)||(row>=2&&b[i-8]===v&&b[i-16]===v));
      b.push(v);
    }
    board=b;
  };
  const matches=()=>{
    const found=new Set();
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const i=r*8+c,v=board[i];if(v<0)continue;
      if(c<=5&&board[i+1]===v&&board[i+2]===v){let k=c;while(k<8&&board[r*8+k]===v)found.add(r*8+k++);}
      if(r<=5&&board[i+8]===v&&board[i+16]===v){let k=r;while(k<8&&board[k*8+c]===v)found.add(k++*8+c);}
    }
    return [...found];
  };
  const render=()=>{
    const el=$("board");
    while(el.children.length<64){
      const i=el.children.length,btn=document.createElement("button");
      btn.className="candy";btn.dataset.index=i;btn.setAttribute("role","gridcell");
      btn.addEventListener("click",()=>{if(performance.now()<suppressClickUntil)return;tap(Number(btn.dataset.index));});
      el.appendChild(btn);
    }
    for(let i=0;i<64;i++){
      const btn=el.children[i],v=board[i];
      btn.dataset.index=i;
      btn.className="candy"+(i===selected?" selected":"")+(v<0?" empty":"");
      btn.textContent=v<0?"":CANDIES[v];
      btn.setAttribute("aria-label",v<0?"Empty":CANDIES[v]);
    }
    $("moves-count").textContent=moves;$("score-count").textContent=score.toLocaleString();
    $("collected-count").textContent=collected;$("goal-count").textContent=goal;$("goal-total").textContent=goal;
    $("goal-progress").style.width=Math.min(100,collected/goal*100)+"%";
    $("level-number").textContent=save.level;$("level-stars").textContent=save.stars;
    $("world-name").textContent=WORLDS[worldIndex()][0].toUpperCase();
  };
  const adjacent=(a,b)=>Math.abs(Math.floor(a/8)-Math.floor(b/8))+Math.abs(a%8-b%8)===1;
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const clearMatches=async()=>{
    let chain=0,hit=matches();
    while(hit.length){
      chain++;hit.forEach(i=>$("board").children[i]?.classList.add("matched"));await sleep(190);hit.forEach(i=>board[i]=-1);collected+=hit.length;score+=hit.length*60*chain;
      render();await sleep(150);
      // Calculate gravity first, then animate the existing grid cells in place.
      const boardEl=$("board"),sourceForDest=new Map(),oldValues=board.slice();
      const next=board.slice();
      for(let c=0;c<8;c++){
        let write=7;
        for(let r=7;r>=0;r--){
          const source=r*8+c,v=oldValues[source];
          if(v>=0){
            const dest=write*8+c;
            next[dest]=v;sourceForDest.set(dest,source);write--;
          }
        }
        while(write>=0)next[write--*8+c]=rand();
      }
      const cells=[...boardEl.children],rects=cells.map(cell=>cell.getBoundingClientRect());
      board=next;
      // Update the candy faces without replacing any DOM nodes.
      for(let dest=0;dest<64;dest++){
        const cell=cells[dest],source=sourceForDest.get(dest);
        const newValue=board[dest];
        cell.style.transition="none";
        cell.style.transform="translateY(0)";
        cell.style.opacity="1";
        cell.textContent=CANDIES[newValue];
        cell.className="candy";
        if(source!==undefined){
          const from=rects[source],to=rects[dest];
          cell.style.transform=`translate(${from.left-to.left}px,${from.top-to.top}px)`;
        }else{
          const row=Math.floor(dest/8);
          cell.style.transform=`translateY(-${(row+1)*(rects[dest].height+4)}px)`;
          cell.style.opacity="0";
        }
      }
      void boardEl.offsetHeight;
      requestAnimationFrame(()=>{
        for(const cell of cells){
          cell.style.transition="transform 420ms cubic-bezier(.2,.75,.25,1), opacity 320ms ease";
          cell.style.transform="translate(0,0)";
          cell.style.opacity="1";
        }
        setTimeout(()=>{
          for(const cell of cells){
            cell.style.transition="";cell.style.transform="";cell.style.opacity="";
          }
        },440);
      });
      await sleep(450);hit=matches();
    }
  };
  const attemptSwap=async(a,b)=>{
    if(busy||!gameActive||paused||!adjacent(a,b)||board[a]<0||board[b]<0)return;
    busy=true;selected=-1;
    const cells=$("board").children,first=cells[a],second=cells[b];
    if(first&&second){
      const ra=first.getBoundingClientRect(),rb=second.getBoundingClientRect();
      first.style.transform=`translate(${rb.left-ra.left}px,${rb.top-ra.top}px) scale(1.04)`;
      second.style.transform=`translate(${ra.left-rb.left}px,${ra.top-rb.top}px) scale(1.04)`;
      first.style.zIndex=second.style.zIndex="2";
    }
    await sleep(170);
    [board[a],board[b]]=[board[b],board[a]];
    if(!matches().length){
      if(first&&second){
        first.style.transform="";second.style.transform="";
      }
      $("game-message").textContent="No match — try another swap!";
      await sleep(180);
      [board[a],board[b]]=[board[b],board[a]];
      render();busy=false;return;
    }
    moves--;render();$("game-message").textContent="Sweet match!";
    await clearMatches();
    busy=false;
    if(collected>=goal){finish(true);return;}
    if(moves<=0){finish(false);return;}
    render();
  };
  const tap=async i=>{
    if(!gameActive||paused||busy||board[i]<0)return;
    if(selected<0){selected=i;render();return;}
    if(selected===i){selected=-1;render();return;}
    if(!adjacent(selected,i)){selected=i;render();return;}
    const a=selected;await attemptSwap(a,i);
  };
  const boardElement=$("board");
  boardElement.addEventListener("pointerdown",e=>{
    const cell=e.target.closest(".candy");
    if(!cell||!gameActive||paused||busy)return;
    pointerStart={index:Number(cell.dataset.index),x:e.clientX,y:e.clientY,cell};
    try{cell.setPointerCapture(e.pointerId);}catch{}
  });
  boardElement.addEventListener("pointermove",e=>{
    if(!pointerStart)return;
    const dx=e.clientX-pointerStart.x,dy=e.clientY-pointerStart.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>5){
      const cell=pointerStart.cell;
      cell.style.transition="none";
      cell.style.transform=`translate(${dx}px,${dy}px) scale(1.06)`;
      cell.style.zIndex="3";
    }
  });
  boardElement.addEventListener("pointerup",e=>{
    if(!pointerStart)return;
    const start=pointerStart;pointerStart=null;
    const dx=e.clientX-start.x,dy=e.clientY-start.y;
    const swiped=Math.max(Math.abs(dx),Math.abs(dy))>=22;
    start.cell.style.transition="none";
    start.cell.style.transform="";
    start.cell.style.zIndex="";
    void start.cell.offsetWidth;
    start.cell.style.transition="";
    if(!swiped)return;
    let target=start.index;
    if(Math.abs(dx)>Math.abs(dy)){
      const col=start.index%8;if(dx>0&&col<7)target++;else if(dx<0&&col>0)target--;
    }else{
      const row=Math.floor(start.index/8);if(dy>0&&row<7)target+=8;else if(dy<0&&row>0)target-=8;
    }
    if(target!==start.index){
      e.preventDefault();
      suppressClickUntil=performance.now()+450;
      attemptSwap(start.index,target);
    }
  });
  boardElement.addEventListener("pointercancel",()=>{pointerStart=null;});
  const startLevel=()=>{
    goal=20+Math.min(30,Math.floor((save.level-1)/4)*2);moves=25+save.upgrades.moves*3;score=0;collected=0;selected=-1;paused=false;boostUsed=false;gameActive=true;
    makeBoard();while(matches().length)makeBoard();
    $("game-message").textContent="Match 3 or more candies!";$("board").classList.remove("paused");show("game-screen");render();
  };
  const finish=won=>{
    gameActive=false;paused=false;
    const reward=won?Math.round((100+Math.floor(score/100))* (1+save.upgrades.magnet*.15)):0;
    if(won){save.coins+=reward;save.stars+=1;save.unlocked=Math.max(save.unlocked,save.level+1);}
    saveGame();$("result-symbol").textContent=won?"★":"♡";$("result-eyebrow").textContent=won?"LEVEL COMPLETE":"OUT OF MOVES";$("result-title").textContent=won?"Sweet victory!":"So close!";
    $("result-copy").textContent=won?"You made the candy world sparkle.":"Give it another try. Your next match could do it!";
    $("reward-count").textContent="+"+reward;$("next-button").textContent=won?"NEXT LEVEL →":"BACK TO MAP";show("result-screen");
  };
  const drawWorlds=()=>{
    $("world-list").innerHTML="";
    WORLDS.forEach((w,i)=>{const unlocked=save.unlocked>=i*20+1;const card=document.createElement("div");card.className="world-card";card.innerHTML='<div class="world-art">'+w[1]+'</div><div class="world-info"><b>'+w[0]+'</b><small>'+w[2]+' · '+w[3]+'</small></div><span class="world-state">'+(unlocked?"UNLOCKED":"🔒")+'</span>';if(unlocked)card.addEventListener("click",()=>{save.level=Math.max(save.level,i*20+1);saveGame();startLevel();});$("world-list").appendChild(card);});
  };
  const drawShop=()=>{
    $("shop-list").innerHTML="";
    UPGRADES.forEach(u=>{const level=save.upgrades[u.id];const card=document.createElement("div");card.className="shop-item";card.innerHTML='<span class="shop-emoji">'+u.emoji+'</span><div class="world-info"><b>'+u.name+' · Lv '+level+'</b><p>'+u.desc+'</p></div><button '+(save.coins<u.cost?"disabled":"")+'>'+u.cost.toLocaleString()+' ✧</button>';card.querySelector("button").addEventListener("click",()=>{if(save.coins<u.cost)return;save.coins-=u.cost;save.upgrades[u.id]++;saveGame();drawShop();});$("shop-list").appendChild(card);});
  };
  $("play-button").addEventListener("click",startLevel);
  $("home-button").addEventListener("click",()=>{gameActive=false;show("home-screen");});
  document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.open==="worlds"){drawWorlds();show("worlds-screen");}else{drawShop();show("shop-screen");}}));
  document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>show("home-screen")));
  $("next-button").addEventListener("click",()=>{if(collected>=goal){save.level++;saveGame();startLevel();}else show("home-screen");});
  $("retry-button").addEventListener("click",startLevel);
  $("shuffle-button").addEventListener("click",()=>{if(save.coins<500){$("game-message").textContent="You need 500 coins to shuffle.";return;}save.coins-=500;saveGame();makeBoard();while(matches().length)makeBoard();selected=-1;render();});
  $("boost-button").addEventListener("click",async()=>{if(boostUsed||!gameActive)return;boostUsed=true;const counts=CANDIES.map((_,v)=>board.filter(x=>x===v).length);const target=counts.indexOf(Math.max(...counts));let hit=[];board.forEach((v,i)=>{if(v===target)hit.push(i);});hit.forEach(i=>board[i]=-1);collected+=hit.length;score+=hit.length*60;render();await sleep(120);for(let c=0;c<8;c++){let write=7;for(let r=7;r>=0;r--){const v=board[r*8+c];if(v>=0){board[write*8+c]=v;write--;}}while(write>=0)board[write--*8+c]=rand();}await clearMatches();render();if(collected>=goal)finish(true);});
  $("pause-button").addEventListener("click",()=>{if(!gameActive)return;paused=!paused;$("board").classList.toggle("paused",paused);$("game-message").textContent=paused?"Paused":"Back to matching!";$("pause-button").textContent=paused?"▶ RESUME":"Ⅱ PAUSE";});
  $("result-screen").addEventListener("click",e=>{if(e.target===$("result-screen"))return;});
  updateWallet();
  if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
})();