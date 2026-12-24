"use strict";

// Le dialogue peut se superposer à une fiche ou à une mission. Seul un choix
// explicite valide l’action. Échap, clic extérieur et close() annulent.
let pendingGameAction=null;
function confirmGameAction(question,label,accept){
  const dialog=document.getElementById("game-confirm");
  if(pendingGameAction||dialog.open) return;
  dialog.querySelector(".talk-note").textContent=question;
  dialog.querySelector(".talk-choice").textContent=label;
  dialog.returnValue="";
  dialog.showModal();
  pendingGameAction=accept;
  dialog.addEventListener("close",()=>{
    const action=pendingGameAction;
    pendingGameAction=null;
    if(dialog.returnValue==="accept") action();
  },{once:true});
}

// Les échanges utilisent aussi un journal caché que la fiche recopie.
// N’habiller que les dialogues autonomes ouverts, sans recréer les boutons,
// leurs données de persuasion, les formulaires ou les contrôles de paiement.
function renderCampConversation(dialog){
  if(!dialog.open) return;
  const name=dialog.querySelector(".talk-head h2")?.textContent||"";
  const portrait=dialog.querySelector(".talk-face img");
  const log=dialog.querySelector(".talk-log");
  // Rapport suivant / nouvel objet du marchand dans la même fenêtre.
  const single=log.querySelector("[id$='-line']");
  if(single?.closest(".talk-say-body")){
    const body=single.parentElement,face=body.previousElementSibling;
    if(body.querySelector("b").textContent!==name){
      body.querySelector("b").textContent=name;
      face.outerHTML=talkMini({name,avatar:{portrait:portrait?.src}});
    }
  }
  const follow=log.scrollHeight-log.scrollTop-log.clientHeight<8;
  for(const line of log.querySelectorAll(".talk-say:not(:has(> .talk-say-body))")){
    const body=document.createElement("span");
    body.className="talk-say-body";
    body.append(...line.childNodes);
    if(!body.querySelector("b")){
      const speaker=document.createElement("b");
      speaker.textContent=name;
      body.prepend(speaker);
    }
    const you=line.classList.contains("talk-say--you");
    const person=you?talkCaptain():{name:body.querySelector("b").textContent||name};
    // Sans portrait (l'usurier) : pas de carré à initiale, la réplique prend la place (Idan : « mieux vaut ne rien mettre »).
    line.classList.toggle("talk-say--sans-portrait",!you&&!portrait);
    line.innerHTML=you||portrait?talkMini(person):"";
    if(!you&&portrait){
      const img=document.createElement("img");
      img.alt="";
      img.src=portrait.src;
      line.firstElementChild.append(img);
    }
    line.append(body);
  }
  if(follow) log.scrollTop=log.scrollHeight;
  for(const list of dialog.querySelectorAll(".talk-options")){
    const buttons=[...list.querySelectorAll("button")];
    buttons.forEach((button,i)=>{
      if(button.querySelector(".talk-choice")) return;
      const number=document.createElement("span"),choice=document.createElement("span");
      number.className="talk-num";
      number.setAttribute("aria-hidden","true");
      number.textContent=String(i+1);
      choice.className="talk-choice";
      choice.append(...button.childNodes);
      button.append(number,choice);
    });
  }
}
function initCampConversations(){
  for(const dialog of document.querySelectorAll("dialog.camp-conversation")){
    if(dialog.id==="game-confirm"){
      dialog.addEventListener("click",event=>{
        const choice=event.target.closest("button");
        if(choice&&dialog.open) dialog.close(choice.value);
      });
    }else{
      const observer=new MutationObserver(()=>renderCampConversation(dialog));
      observer.observe(dialog,{attributes:true,attributeFilter:["open"],childList:true,subtree:true});
    }
    dialog.addEventListener("keydown",event=>{
      if(event.target.matches("input,textarea,select")||event.altKey||event.metaKey||event.ctrlKey) return;
      if(event.key==="Escape"||/^[1-9]$/.test(event.key)) event.stopPropagation();
      if(event.repeat||!/^[1-9]$/.test(event.key)) return;
      const button=dialog.querySelectorAll(".talk-options button")[Number(event.key)-1];
      if(button&&!button.disabled){ event.preventDefault(); button.click(); }
    });
  }
}
if(typeof document!=="undefined") initCampConversations();
