import { getPatchCardPlacement, getNestedPatchCardPlacement, clampPatchCardPosition } from "./patch-card-placement.js";

const HOVER_DELAY_MS=200;

function bindActivation(button,activate){
  let touch, consumedTouch=false;
  button.addEventListener("pointerdown",event=>{
    consumedTouch=false;
    touch=event.pointerType==="touch"?{id:event.pointerId,x:event.clientX,y:event.clientY}:null;
  });
  button.addEventListener("pointercancel",()=>{touch=null;});
  button.addEventListener("pointerup",event=>{
    if(event.pointerId!==touch?.id)return;
    const distance=Math.hypot(event.clientX-touch.x,event.clientY-touch.y);
    touch=null;
    const bounds=button.getBoundingClientRect();
    if(distance>9||event.clientX<bounds.left||event.clientX>bounds.right||
      event.clientY<bounds.top||event.clientY>bounds.bottom)return;
    // Chromium can suppress the follow-up click immediately after a touch drag.
    consumedTouch=true;
    activate();
  });
  button.addEventListener("click",event=>{
    if(consumedTouch&&event.detail!==0)return;
    activate();
  });
}

export function createPatchCardWindows(createPanel, renderCard){
  const cardsByTrigger=new Map();
  const cardsByPanel=new Map();
  const pinnedCards=new Map();
  let nextId=0, layer=20, timer, focusOnClose=false;
  let pendingHover;
  const viewport=()=>({width:document.documentElement.clientWidth,height:window.innerHeight});

  function foreground(card){
    card.layer=++layer;
    card.panel.style.zIndex=String(card.layer);
  }

  function close(card,restoreFocus=false){
    for(const child of [...cardsByTrigger.values()]){
      if(child.parent!==card)continue;
      if(child.pinned)child.parent=null;
      else close(child);
    }
    if(card.pinned)pinnedCards.delete(card.key);
    cardsByTrigger.delete(card.trigger);
    cardsByPanel.delete(card.panel);
    resizeObserver.unobserve(card.panel);
    card.trigger.removeAttribute("aria-controls");
    card.trigger.setAttribute("aria-expanded","false");
    card.panel.remove();
    if(restoreFocus&&card.trigger.isConnected){
      focusOnClose=true;
      card.trigger.focus({preventScroll:true});
      focusOnClose=false;
    }
  }

  function hide(){
    cancelHover();
    for(const card of [...cardsByTrigger.values()]){
      if(!card.pinned&&cardsByTrigger.has(card.trigger))close(card);
    }
  }

  function place(card){
    const viewportSize=viewport();
    const {panel,body,trigger,position,parent}=card;
    const scroll=body.scrollTop;
    panel.style.removeProperty("--p-card-space");
    let placement;
    if(position){
      placement=clampPatchCardPosition(position,panel.getBoundingClientRect(),viewportSize);
      card.position={left:placement.left,top:placement.top};
    }else{
      const anchor=trigger.getBoundingClientRect();
      const bounds=parent?.body.getBoundingClientRect();
      if(!trigger.isConnected||anchor.bottom<=0||anchor.top>=viewportSize.height||
        (bounds&&(anchor.bottom<=bounds.top||anchor.top>=bounds.bottom))){
        close(card);
        return;
      }
      const size=panel.getBoundingClientRect();
      placement=parent
        ? getNestedPatchCardPlacement(anchor,size,viewportSize,parent.panel.getBoundingClientRect())
        : getPatchCardPlacement(anchor,size,viewportSize);
      if(placement.maxHeight<card.head.offsetHeight+2){
        placement=clampPatchCardPosition({left:placement.left,top:placement.top},size,viewportSize);
      }
    }
    panel.style.setProperty("--p-card-space",placement.maxHeight+"px");
    panel.style.left=placement.left+"px";
    panel.style.top=placement.top+"px";
    body.scrollTop=scroll;
  }

  const resizeObserver=new ResizeObserver(entries=>{
    for(const {target} of entries){
      const card=cardsByPanel.get(target);
      if(card)place(card);
    }
  });

  function scheduleClose(){
    clearTimeout(timer);
    timer=setTimeout(()=>{
      const keep=new Set();
      for(const card of cardsByTrigger.values()){
        // Keep only the hovered/focused card and its ancestors, never unrelated siblings.
        if(card.trigger.matches(":hover,:focus-visible")||card.panel.matches(":hover,:focus-within")){
          for(let node=card;node;node=node.parent)keep.add(node);
        }
      }
      for(const card of [...cardsByTrigger.values()]){
        if(!card.pinned&&!keep.has(card)&&cardsByTrigger.has(card.trigger))close(card);
      }
    },220);
  }

  function move(card,left,top){
    card.position={left,top};
    place(card);
    for(const child of [...cardsByTrigger.values()]){
      if(child.parent===card&&!child.pinned)place(child);
    }
  }

  function pin(card){
    if(card.pinned)return;
    if(card.parent&&!card.parent.pinned)pin(card.parent);
    // Keep the viewport position even after a tab change removes the original trigger.
    const {left,top}=card.panel.getBoundingClientRect();
    card.pinned=true;
    card.panel.dataset.pinned="";
    card.head.tabIndex=0;
    card.head.setAttribute("aria-label","Переместить карточку стрелками");
    pinnedCards.set(card.key,card);
    move(card,left,top);
    foreground(card);
  }

  function bindPanel(card){
    const {panel,head,body,closeButton}=card;
    bindActivation(closeButton,()=>close(card,true));
    let drag;
    panel.addEventListener("pointerdown",()=>{if(card.pinned)foreground(card);});
    panel.addEventListener("pointerenter",scheduleClose);
    panel.addEventListener("pointerleave",scheduleClose);
    panel.addEventListener("focusout",scheduleClose);
    body.addEventListener("scroll",()=>{
      for(const child of [...cardsByTrigger.values()]){
        if(child.parent===card&&!child.pinned)place(child);
      }
    },{passive:true});
    head.addEventListener("pointerdown",event=>{
      if(!card.pinned||event.button!==0||event.target.closest("button,a"))return;
      const {left,top}=panel.getBoundingClientRect();
      drag={id:event.pointerId,x:event.clientX-left,y:event.clientY-top};
      head.setPointerCapture(event.pointerId);
      panel.dataset.dragging="";
      head.focus({preventScroll:true});
      event.preventDefault();
    });
    head.addEventListener("pointermove",event=>{
      if(event.pointerId===drag?.id)move(card,event.clientX-drag.x,event.clientY-drag.y);
    });
    head.addEventListener("lostpointercapture",()=>{
      drag=null;
      delete panel.dataset.dragging;
    });
    head.addEventListener("keydown",event=>{
      if(!card.pinned||event.target!==head)return;
      const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
      if(!delta)return;
      event.preventDefault();
      const step=event.shiftKey?50:16;
      const {left,top}=card.position;
      foreground(card);
      move(card,left+step*delta[0],top+step*delta[1]);
    });
  }

  function cancelHover(){
    if(!pendingHover)return;
    clearTimeout(pendingHover.timer);
    pendingHover=null;
  }

  function scheduleHover(trigger){
    cancelHover();
    pendingHover={trigger,timer:setTimeout(()=>{
      pendingHover=null;
      if(trigger.isConnected&&trigger.matches(":hover"))open(trigger);
    },HOVER_DELAY_MS)};
  }

  function open(trigger,lock=false){
    if(focusOnClose)return;
    cancelHover();
    scheduleClose();
    const key=trigger.dataset.patchTerm;
    const existing=cardsByTrigger.get(trigger);
    const pinned=pinnedCards.get(key);
    if(pinned){
      if(lock){
        if(existing===pinned)close(pinned,true);
        else{
          if(existing)close(existing);
          foreground(pinned);
          pinned.panel.focus({preventScroll:true});
        }
      }
      return;
    }
    if(existing){
      if(lock){
        pin(existing);
        existing.panel.focus({preventScroll:true});
      }
      return;
    }

    const parent=cardsByPanel.get(trigger.closest(".p-context"));
    const ancestors=new Set();
    for(let node=parent;node;node=node.parent)ancestors.add(node);
    for(const candidate of [...cardsByTrigger.values()]){
      if(!candidate.pinned&&!ancestors.has(candidate)&&cardsByTrigger.has(candidate.trigger))close(candidate);
    }
    const card={key,trigger,parent,pinned:false,position:null};
    Object.assign(card,createPanel("patch-context-"+(++nextId)));
    cardsByTrigger.set(trigger,card);
    cardsByPanel.set(card.panel,card);
    bindPanel(card);
    renderCard(card);
    trigger.setAttribute("aria-controls",card.panel.id);
    trigger.setAttribute("aria-expanded","true");
    card.panel.hidden=false;
    foreground(card);
    place(card);
    if(!cardsByPanel.has(card.panel))return;
    if(lock){
      pin(card);
      card.panel.focus({preventScroll:true});
    }
    resizeObserver.observe(card.panel);
  }

  document.addEventListener("pointerdown",event=>{
    if(!event.target.closest(".p-context,[data-patch-term]"))hide();
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||event.defaultPrevented)return;
    cancelHover();
    if(!cardsByTrigger.size)return;
    const cards=[...cardsByTrigger.values()].sort((a,b)=>a.layer-b.layer);
    const origin=cards.findLast(card=>card.pinned&&card.trigger.isConnected&&!card.trigger.closest(".p-context"));
    event.stopPropagation();
    clearTimeout(timer);
    for(const card of cards.reverse()){
      if(cardsByPanel.has(card.panel))close(card,card===origin);
    }
  });
  window.addEventListener("scroll",()=>{
    for(const card of [...cardsByTrigger.values()]){
      if(!card.pinned&&cardsByPanel.has(card.panel))place(card);
    }
  },{passive:true});
  window.addEventListener("resize",()=>{
    for(const card of [...cardsByTrigger.values()]){
      if(cardsByPanel.has(card.panel))place(card);
    }
  });

  return {
    hide,
    bind(trigger,key,from){
      trigger.dataset.patchTerm=key;
      trigger.dataset.fromPatchRow=from;
      trigger.setAttribute("aria-expanded","false");
      trigger.addEventListener("pointerenter",event=>{
        if(event.pointerType==="mouse")scheduleHover(trigger);
      });
      trigger.addEventListener("pointerleave",()=>{
        if(pendingHover?.trigger===trigger)cancelHover();
        scheduleClose();
      });
      // Pointer activation pins directly; don't insert a popup between touch focus and click.
      trigger.addEventListener("focus",()=>{if(trigger.matches(":focus-visible"))open(trigger);});
      trigger.addEventListener("blur",scheduleClose);
      bindActivation(trigger,()=>open(trigger,true));
    },
  };
}
