(function(){var emb=false;try{emb=window.self!==window.top}catch(e){emb=true}
if(!emb)return;var R=document.documentElement,last=null;R.classList.add("embed");
function paint(el,m){var s=el.style,v=m.vars||{};for(var k in v)if(v[k])s.setProperty(k,v[k]);
 s.setProperty("--pri-soft","color-mix(in srgb,var(--pri) 11%,var(--card))");s.setProperty("--ok-soft","color-mix(in srgb,var(--ok) 13%,var(--card))");s.setProperty("--bad-soft","color-mix(in srgb,var(--bad) 12%,var(--card))");
 s.setProperty("--ex","color-mix(in srgb,var(--amb) 65%,var(--ink))");s.setProperty("--ex-bg","color-mix(in srgb,var(--amb) 15%,var(--card))");s.setProperty("--soft","var(--pri-soft)");s.setProperty("--exb","var(--ex-bg)");
 s.colorScheme=m.dark?"dark":"light";el.setAttribute("data-theme",m.dark?"dark":"light");if(m.skin)el.setAttribute("data-skin",m.skin);else el.removeAttribute("data-skin")}
function frames(){[].forEach.call(document.querySelectorAll("iframe"),function(f){try{if(last&&f.contentDocument&&f.contentDocument.documentElement)paint(f.contentDocument.documentElement,last)}catch(e){}})}
addEventListener("message",function(e){if(e.origin!==location.origin)return;var m=e.data;if(m&&m.type==="aula-theme"){last=m;paint(R,m);frames()}});
document.addEventListener("load",function(e){if(e.target&&e.target.tagName==="IFRAME")frames()},true);
try{parent.postMessage({type:"aula-theme-request"},location.origin)}catch(x){}})();
/* «Solo Aprende»: la plataforma abre el material con ?solo=aprende cuando el docente habilita
   únicamente los apuntes y los contenidos interactivos (Aprende y Diagnostica). Se ocultan las
   prácticas (Construye) y la actividad de evaluación, y sus accesos regresan al inicio. */
(function(){if(!/[?&]solo=aprende(&|$)/.test(location.search)||typeof home!="function")return;
var NOTA='<div class="solo-nota"><b>Por ahora:</b> apuntes, ejercicios y simuladores. Las prácticas y la actividad de evaluación se abrirán más adelante.</div>';
function clean(){[].forEach.call(document.querySelectorAll('[data-g="pr"],[data-g="ev"],#tabs [data-t="c"]'),function(b){var li=b.closest("li.ps"),prev=b.previousElementSibling;if(!li&&prev&&prev.classList.contains("sh"))prev.remove();(li||b).remove()});
 var h=document.querySelector(".hero2");if(h&&!document.querySelector(".solo-nota"))h.insertAdjacentHTML("afterend",NOTA)}
var s=document.createElement("style");s.textContent='.solo-nota{margin:12px 0;padding:10px 14px;border-radius:12px;border-left:4px solid var(--amb,#f2a900);background:var(--ex-bg,#fdf6e3);color:var(--ink,#14213d);font-size:14px;line-height:1.4}';document.head.appendChild(s);
window.pracs=window.prac=window.evw=window.simulacro=function(){home()};
new MutationObserver(clean).observe(document.body,{childList:true,subtree:true});clean()})();
