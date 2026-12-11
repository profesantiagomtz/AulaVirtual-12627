/* Avance a salvo (2026-12-11). Alumnos reportaron que al regresar a una actividad «marca 0 y hay que empezar de nuevo».
   1) Borradores: lo que el alumno escribe o elige en una actividad se guarda al instante (ST.dr) y se vuelve a poner al
      regresar, aunque haya salido del material, recargado la página o cambiado de app (Excel, Word) en el celular.
   2) Volver donde ibas: si sale y entra en menos de 3 horas, el material abre en la misma sección y página (ST.lv).
   3) Dos pestañas (plataforma y pantalla completa): la que quedó atrás ya no pisa el avance de la otra; al volver a ella
      se recarga con lo más nuevo. */
(function(){if(typeof KEY!="string"||typeof ST!="object"||!ST)return;
var MAINEL=document.getElementById("main"),SIDEEL=document.getElementById("side"),wt=null,stale=false,RESUME=3*3600e3;
function write(){clearTimeout(wt);wt=setTimeout(function(){try{localStorage.setItem(KEY,JSON.stringify(ST))}catch(e){}},300)}
function here(){var b=SIDEEL&&SIDEEL.querySelector(".sl.on[data-g]");return b?b.dataset.g:""}
// Campos de las actividades que califica «Revisar» (los simuladores con data-id ya guardan lo suyo).
var SEL='.ti,.q select,.pwt,.cm,.ck,.cc,.sim .sc input';
function fields(pg){return [].filter.call(pg.querySelectorAll(SEL),function(x){return !x.closest("[data-id]")})}
function pageKey(pg){var st=document.getElementById("stage"),g=here();if(!st||!g||pg.parentNode!==st||pg.querySelector("[data-gen]"))return "";return g+":"+[].indexOf.call(st.children,pg)}
function snap(pg){var f=fields(pg),o=pg.querySelector(".ord"),v={f:f.map(function(x){return x.type=="checkbox"||x.type=="radio"?(x.checked?1:0):x.value})};
 if(o)v.o=[].map.call(o.querySelectorAll("li"),function(li){return li.dataset.i});return v}
function empty(v){return !(v.f.some(function(x){return x!==""&&x!==0})||v.o)}
function save(pg){var k=pageKey(pg);if(!k)return;var v=snap(pg);if(!ST.dr)ST.dr={};if(empty(v)){if(!ST.dr[k])return;delete ST.dr[k]}else ST.dr[k]=v;write()}
function restore(pg){var f=fields(pg),o=pg.querySelector(".ord");if((!f.length&&!o)||(f[0]||o)._dr)return;(f[0]||o)._dr=1;
 var k=pageKey(pg),v=k&&ST.dr&&ST.dr[k];if(!v)return;
 if(v.f&&v.f.length==f.length)f.forEach(function(x,i){var y=v.f[i];if(x.type=="checkbox"||x.type=="radio"){if(y&&!x.checked){x.checked=true;x.dispatchEvent(new Event("change",{bubbles:true}))}}else if(x.value===""&&y!==""&&y!=null){x.value=y;if(x.tagName=="SELECT"&&x.value!==y)x.value=""}});
 if(o&&v.o){var lis=[].slice.call(o.querySelectorAll("li")),by={};lis.forEach(function(li){by[li.dataset.i]=li});if(v.o.length==lis.length&&v.o.every(function(i){return by[i]}))v.o.forEach(function(i){o.appendChild(by[i])})}}
function sweep(){var st=document.getElementById("stage");if(st)[].forEach.call(st.children,restore);
 var g=here();if(g&&g!="home"&&g!="ev"&&g!="doc"&&g!="g"){var lv=ST.lv||{};if(lv.s!==g||Date.now()-(lv.t||0)>60e3){ST.lv={s:g,t:Date.now()};write()}}}
function pgOf(e){var st=document.getElementById("stage"),pg=e.target&&e.target.closest&&e.target.closest(".pg");return st&&pg&&pg.parentNode===st?pg:null}
document.addEventListener("input",function(e){var pg=pgOf(e);if(pg)save(pg)},true);
document.addEventListener("change",function(e){var pg=pgOf(e);if(pg)save(pg)},true);
document.addEventListener("click",function(e){if(!e.target.closest||!e.target.closest(".mvb"))return;var pg=pgOf(e);if(pg)setTimeout(function(){save(pg)},0)});
if(MAINEL)new MutationObserver(function(){sweep()}).observe(MAINEL,{childList:true,subtree:true});
// Otra pestaña del mismo navegador guardó: se toma su avance para no pisarlo y, al volver aquí, se recarga.
function core(o){var c={};for(var k in o)if(k!="lv"&&k!="dr")c[k]=o[k];return JSON.stringify(c)}
addEventListener("storage",function(e){if(!e.key||e.key.indexOf(KEY)!==0)return;
 if(e.key===KEY){var n=null;try{n=JSON.parse(e.newValue||"null")}catch(x){}if(!n||typeof n!="object")return;var changed=core(n)!==core(ST);
  for(var k in ST)delete ST[k];for(k in n)ST[k]=n[k];if(!changed)return}
 else if(e.newValue===e.oldValue)return;
 stale=true});
function back(e){if(!stale||document.hidden)return;stale=false;if(e&&e.type=="pointerdown"){e.preventDefault();e.stopPropagation()}location.reload()}
document.addEventListener("visibilitychange",back);addEventListener("focus",back);addEventListener("pageshow",back);document.addEventListener("pointerdown",back,true);
// Volver donde ibas.
document.addEventListener("DOMContentLoaded",function(){var lv=ST.lv;if(!lv||!lv.s||Date.now()-(lv.t||0)>RESUME)return;
 var ok=lv.s=="pr"||lv.s=="diag"||(typeof SC=="function"&&SC(lv.s));if(!ok||typeof go2!="function")return;
 if(lv.s=="pr"&&/[?&]solo=aprende(&|$)/.test(location.search))return;try{go2(lv.s)}catch(x){}});
})();
