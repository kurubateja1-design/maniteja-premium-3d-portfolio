'use strict';
const menu=document.querySelector('.menu-btn');
const nav=document.querySelector('#navigation');
menu.addEventListener('click',()=>{
 const open=menu.getAttribute('aria-expanded')==='true';
 menu.setAttribute('aria-expanded',String(!open));
 menu.setAttribute('aria-label',open?'Open menu':'Close menu');
 nav.classList.toggle('open',!open);
});
nav.addEventListener('click',event=>{if(event.target.matches('a')){menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open menu');nav.classList.remove('open')}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open menu');nav.classList.remove('open')}});
const stages=[
 ['The browser asks.','The client sends a GET request asking for student ID 1.'],
 ['The controller receives it.','The controller reads the request and calls the service method for student ID 1.'],
 ['The service handles the logic.','The service decides what needs to happen and asks the repository to find student ID 1.'],
 ['The repository looks up the data.','The repository uses JPA and Hibernate to find the matching record in the database.'],
 ['The database returns a result.','The result travels back through the repository, service and controller. The browser receives a response.']
];
let step=0;
const stageButtons=[...document.querySelectorAll('[data-stage]')];
const planes=[...document.querySelectorAll('[data-plane]')];
const next=document.getElementById('next-stage'),prev=document.getElementById('prev-stage');
function showStage(index){
 step=Math.max(0,Math.min(stages.length-1,index));
 stageButtons.forEach((b,i)=>{b.classList.toggle('active',i===step);b.setAttribute('aria-pressed',String(i===step))});
 planes.forEach((p,i)=>p.classList.toggle('active',i===step));
 document.getElementById('stage-count').textContent='Step '+(step+1)+' of '+stages.length;
 document.getElementById('stage-title').textContent=stages[step][0];
 document.getElementById('stage-text').textContent=stages[step][1];
 prev.disabled=step===0;next.textContent=step===stages.length-1?'Start again':'Next step';
}
stageButtons.forEach((b,i)=>b.addEventListener('click',()=>showStage(i)));
next.addEventListener('click',()=>showStage(step===stages.length-1?0:step+1));
prev.addEventListener('click',()=>showStage(step-1));
showStage(0);
